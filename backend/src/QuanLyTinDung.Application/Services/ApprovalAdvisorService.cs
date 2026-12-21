using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Application.Services;

/// <summary>
/// Trợ lý quyết định tín dụng (Smart Approval Assistant).
///
/// Gom các kiểm tra nghiệp vụ đã có sẵn trong hệ thống về một chỗ:
/// - Thẩm định đã hoàn tất chưa
/// - Điểm rủi ro / tỷ lệ nợ-thu nhập
/// - Tài sản bảo đảm và LTV thực tế
/// - Bảo hiểm còn hiệu lực
/// - Hạn mức phê duyệt theo vai
/// - Kỳ hạn trong sản phẩm vay
///
/// Toàn bộ là hàm thuần: không đọc/ghi database, không phụ thuộc HTTP.
/// Nhờ vậy test được bằng xUnit mà không cần SQL Server.
///
/// Quyết định của trợ lý là GỢI Ý. Người phê duyệt vẫn là người quyết định,
/// và quyết định thật vẫn được ghi vào bảng phe_duyet như trước.
/// </summary>
public interface IApprovalAdvisorService
{
    ApprovalAdvisorResult Advise(ApprovalAdvisorInput input);
    ApprovalScenarioComparison AdviseScenario(ApprovalAdvisorInput baseline, ApprovalScenarioRequest scenario);
}

public class ApprovalAdvisorService : IApprovalAdvisorService
{
    // Ngưỡng nghiệp vụ. Giữ ở đây (thay vì rải rác trong controller) để test được.
    public const decimal DiemRuiRoCanhBao = 40m;      // từ 40 điểm → cần xem xét
    public const decimal DiemRuiRoTuChoi = 70m;       // từ 70 điểm → không nên duyệt
    public const decimal TyLeNoThuNhapCanhBao = 0.40m; // DTI 40% → cần xem xét
    public const decimal TyLeNoThuNhapTuChoi = 0.60m; // DTI 60% → không nên duyệt
    public const decimal LtvToiDa = 0.85m;            // LTV > 85% → không nên duyệt
    public const decimal LtvCanhBao = 0.75m;          // LTV > 75% → cần xem xét
    public const int SoNgayChoCanhBao = 3;
    public const int SoNgayChoTuChoi = 10;

    private static string Pass => "PASS";
    private static string Warn => "WARN";
    private static string Fail => "FAIL";

    public ApprovalAdvisorResult Advise(ApprovalAdvisorInput input)
    {
        return AdviseCore(input);
    }

    public ApprovalScenarioComparison AdviseScenario(ApprovalAdvisorInput baseline, ApprovalScenarioRequest scenario)
    {
        var currentValues = CalculateScenarioValues(baseline, baseline.SoTienDeNghi, baseline.KyHanThang,
            baseline.ThuNhapXacMinh ?? 0m, baseline.ChiPhiHangThang ?? 0m,
            baseline.GiaTriTaiSanBaoDam ?? 0m, baseline.LaiSuatSanPham.HasValue ? baseline.LaiSuatSanPham.Value * 100m : 0m);
        var simulatedValues = CalculateScenarioValues(baseline, scenario.SoTienDeNghi, scenario.KyHanThang,
            scenario.ThuNhapThang, scenario.ChiPhiHangThang, scenario.GiaTriTaiSanBaoDam, scenario.LaiSuatNam);

        var currentInput = ApplyScenarioToInput(baseline, currentValues);
        var simulatedInput = ApplyScenarioToInput(baseline, simulatedValues);
        return new ApprovalScenarioComparison
        {
            HienTai = new ApprovalScenarioResult { GiaTri = currentValues, KhuyenNghi = AdviseCore(currentInput) },
            MoPhong = new ApprovalScenarioResult { GiaTri = simulatedValues, KhuyenNghi = AdviseCore(simulatedInput) }
        };
    }

    private ApprovalAdvisorResult AdviseCore(ApprovalAdvisorInput input)
    {
        var checks = new List<ApprovalAdvisorCheck>();
        var failures = 0;
        var warnings = 0;

        // ---- 1. Thẩm định ----
        if (input.DaThamDinh != true)
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "THAM_DINH",
                Nhan = "Thẩm định chưa hoàn tất",
                TrangThai = Fail,
                ChiTiet = "Hồ sơ chưa có kết quả thẩm định. Không nên phê duyệt khi chưa đánh giá rủi ro."
            });
            failures++;
        }
        else
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "THAM_DINH",
                Nhan = "Thẩm định đã hoàn tất",
                TrangThai = Pass,
                ChiTiet = "Hồ sơ đã được thẩm định và sẵn sàng cho bước phê duyệt."
            });
        }

        // ---- 2. Điểm rủi ro ----
        if (input.DiemRuiRo.HasValue)
        {
            var diem = input.DiemRuiRo.Value;
            if (diem >= DiemRuiRoTuChoi)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DIEM_RUI_RO",
                    Nhan = "Điểm rủi ro rất cao",
                    TrangThai = Fail,
                    ChiTiet = $"Điểm rủi ro {diem:0}/100, từ {DiemRuiRoTuChoi:0} điểm trở lên không nên phê duyệt."
                });
                failures++;
            }
            else if (diem >= DiemRuiRoCanhBao)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DIEM_RUI_RO",
                    Nhan = "Điểm rủi ro ở mức cần xem xét",
                    TrangThai = Warn,
                    ChiTiet = $"Điểm rủi ro {diem:0}/100, từ {DiemRuiRoCanhBao:0} điểm trở lên cần thẩm định viên giải trình thêm."
                });
                warnings++;
            }
            else
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DIEM_RUI_RO",
                    Nhan = "Điểm rủi ro trong ngưỡng chấp nhận",
                    TrangThai = Pass,
                    ChiTiet = $"Điểm rủi ro {diem:0}/100, dưới ngưỡng cảnh báo {DiemRuiRoCanhBao:0}."
                });
            }
        }

        // ---- 3. Tỷ lệ nợ / thu nhập ----
        if (input.TyLeNoThuNhap.HasValue)
        {
            var dti = input.TyLeNoThuNhap.Value;
            var pDti = dti * 100m;
            if (dti >= TyLeNoThuNhapTuChoi)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DTI",
                    Nhan = "Tỷ lệ nợ/thu nhập vượt ngưỡng",
                    TrangThai = Fail,
                    ChiTiet = $"DTI {pDti:0.0}%, từ {TyLeNoThuNhapTuChoi * 100m:0}% trở lên không nên phê duyệt."
                });
                failures++;
            }
            else if (dti >= TyLeNoThuNhapCanhBao)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DTI",
                    Nhan = "Tỷ lệ nợ/thu nhập ở mức cần xem xét",
                    TrangThai = Warn,
                    ChiTiet = $"DTI {pDti:0.0}%, từ {TyLeNoThuNhapCanhBao * 100m:0}% trở lên cần kiểm tra thêm khả năng trả nợ."
                });
                warnings++;
            }
            else
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "DTI",
                    Nhan = "Tỷ lệ nợ/thu nhập phù hợp",
                    TrangThai = Pass,
                    ChiTiet = $"DTI {pDti:0.0}%, dưới ngưỡng cảnh báo {TyLeNoThuNhapCanhBao * 100m:0}%."
                });
            }
        }

        // ---- 4. Tài sản bảo đảm theo yêu cầu sản phẩm ----
        if (input.YeuCauTaiSanBaoDam && input.CoTaiSanBaoDam != true)
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "TAI_SAN_BAO_DAM",
                Nhan = "Thiếu tài sản bảo đảm",
                TrangThai = Fail,
                ChiTiet = "Sản phẩm vay yêu cầu tài sản bảo đảm nhưng hồ sơ chưa có."
            });
            failures++;
        }
        else if (input.CoTaiSanBaoDam == true)
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "TAI_SAN_BAO_DAM",
                Nhan = "Đã có tài sản bảo đảm",
                TrangThai = Pass,
                ChiTiet = $"Giá trị ước tính {input.GiaTriTaiSanBaoDam ?? 0:N0}đ."
            });

            // ---- 5. LTV thực tế ----
            if (input.TyLeVayGiaTriTS.HasValue && input.GiaTriTaiSanBaoDam.HasValue && input.GiaTriTaiSanBaoDam > 0)
            {
                var ltvThucTe = input.SoTienDeNghi / input.GiaTriTaiSanBaoDam.Value;
                if (ltvThucTe > LtvToiDa)
                {
                    checks.Add(new ApprovalAdvisorCheck
                    {
                        Ma = "LTV",
                        Nhan = "LTV thực tế vượt ngưỡng",
                        TrangThai = Fail,
                        ChiTiet = $"Số tiền đề nghị tương đương {ltvThucTe * 100m:0.0}% giá trị tài sản, vượt {LtvToiDa * 100m:0}%."
                    });
                    failures++;
                }
                else if (ltvThucTe > LtvCanhBao)
                {
                    checks.Add(new ApprovalAdvisorCheck
                    {
                        Ma = "LTV",
                        Nhan = "LTV thực tế ở mức cần xem xét",
                        TrangThai = Warn,
                        ChiTiet = $"Số tiền đề nghị tương đương {ltvThucTe * 100m:0.0}% giá trị tài sản, vượt {LtvCanhBao * 100m:0}%."
                    });
                    warnings++;
                }
                else
                {
                    checks.Add(new ApprovalAdvisorCheck
                    {
                        Ma = "LTV",
                        Nhan = "LTV thực tế trong ngưỡng",
                        TrangThai = Pass,
                        ChiTiet = $"Số tiền đề nghị tương đương {ltvThucTe * 100m:0.0}% giá trị tài sản."
                    });
                }
            }

            // ---- 6. Bảo hiểm ----
            if (input.BaoHiemConHieuLuc == false)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "BAO_HIEM",
                    Nhan = "Bảo hiểm tài sản không còn hiệu lực",
                    TrangThai = Warn,
                    ChiTiet = "Hợp đồng bảo hiểm đã hết hạn hoặc không có. Cần yêu cầu bổ sung trước khi giải ngân."
                });
                warnings++;
            }
            else if (input.BaoHiemConHieuLuc == true)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "BAO_HIEM",
                    Nhan = "Bảo hiểm tài sản còn hiệu lực",
                    TrangThai = Pass,
                    ChiTiet = "Tài sản bảo đảm đã được bảo hiểm."
                });
            }
        }

        // ---- 7. Hạn mức phê duyệt theo vai ----
        if (input.HanMucPheDuyet.HasValue)
        {
            var limit = input.HanMucPheDuyet.Value;
            if (input.SoTienDeNghi > limit)
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "HAN_MUC",
                    Nhan = "Vượt hạn mức phê duyệt của vai",
                    TrangThai = Fail,
                    ChiTiet = $"Số tiền {input.SoTienDeNghi:N0}đ vượt hạn mức {limit:N0}đ → cần cấp phê duyệt cao hơn."
                });
                failures++;
            }
            else
            {
                checks.Add(new ApprovalAdvisorCheck
                {
                    Ma = "HAN_MUC",
                    Nhan = "Trong hạn mức phê duyệt của vai",
                    TrangThai = Pass,
                    ChiTiet = $"Số tiền đề nghị nằm trong hạn mức {limit:N0}đ."
                });
            }
        }

        // ---- 8. Kỳ hạn trong sản phẩm vay ----
        if (input.KyHanToiThieu.HasValue && input.KyHanToiDa.HasValue
            && (input.KyHanThang < input.KyHanToiThieu.Value || input.KyHanThang > input.KyHanToiDa.Value))
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "KY_HAN",
                Nhan = "Kỳ hạn nằm ngoài sản phẩm vay",
                TrangThai = Fail,
                ChiTiet = $"{input.KyHanThang} tháng, sản phẩm cho phép {input.KyHanToiThieu}–{input.KyHanToiDa} tháng."
            });
            failures++;
        }

        // ---- 9. SLA chờ ----
        if (input.SoNgayCho >= SoNgayChoTuChoi)
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "SLA",
                Nhan = "Hồ sơ chờ quá lâu",
                TrangThai = Warn,
                ChiTiet = $"Đã chờ {input.SoNgayCho} ngày (ngưỡng cảnh báo {SoNgayChoCanhBao} ngày)."
            });
            warnings++;
        }
        else if (input.SoNgayCho >= SoNgayChoCanhBao)
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "SLA",
                Nhan = "Hồ sơ đang trễ hạn",
                TrangThai = Warn,
                ChiTiet = $"Đã chờ {input.SoNgayCho} ngày."
            });
            warnings++;
        }

        // ---- 10. Khuyến nghị của thẩm định viên ----
        if (!string.IsNullOrWhiteSpace(input.KhuyenNgh)
            && !input.KhuyenNgh.Equals("DE_NGHI_DUYET", StringComparison.OrdinalIgnoreCase))
        {
            checks.Add(new ApprovalAdvisorCheck
            {
                Ma = "KHUYEN_NGH",
                Nhan = "Thẩm định viên không đề nghị duyệt",
                TrangThai = Warn,
                ChiTiet = $"Thẩm định viên ghi nhận: {input.KhuyenNgh}. Cần đọc ghi chú trước khi quyết định."
            });
            warnings++;
        }

        // ---- Tổng hợp ----
        string khuyenNghi;
        if (failures > 0) khuyenNghi = "TU_CHOI";
        else if (warnings > 0) khuyenNghi = "XEM_XET";
        else khuyenNghi = "DUYET";

        // Độ tin cậy: mỗi lỗi chặn trừ 35 điểm, mỗi cảnh báo trừ 10,
        // mỗi kiểm tra đạt cộng 4. Bù lại 50 điểm nền.
        var diemTinDong = 50 + checks.Count(c => c.TrangThai == Pass) * 4 - warnings * 10 - failures * 35;
        diemTinDong = Math.Clamp(diemTinDong, 0, 100);

        var tomTat = khuyenNghi switch
        {
            "DUYET" => "Hồ sơ đáp ứng các điều kiện kiểm soát. Có thể phê duyệt.",
            "TU_CHOI" => "Hồ sơ có điểm vi phạm cần xử lý trước khi phê duyệt.",
            _ => "Hồ sơ đạt phần lớn điều kiện nhưng còn điểm cần xem xét thêm."
        };

        return new ApprovalAdvisorResult
        {
            KhangKhuyenDinh = khuyenNghi,
            DiemTinDong = diemTinDong,
            SoTienDeNghiDuyet = khuyenNghi == "TU_CHOI" ? 0 : input.SoTienDeNghi,
            LaiSuatDeNghi = input.LaiSuatSanPham.HasValue ? input.LaiSuatSanPham * 100m : null,
            TomTat = tomTat,
            KiemTra = checks,
            DecisionAssurance = BuildDecisionAssurance(input, checks, khuyenNghi)
        };
    }

    private static DecisionAssuranceResult BuildDecisionAssurance(
        ApprovalAdvisorInput input,
        IReadOnlyCollection<ApprovalAdvisorCheck> checks,
        string verdict)
    {
        var failures = checks.Where(c => c.TrangThai == Fail).ToList();
        var warnings = checks.Where(c => c.TrangThai == Warn).ToList();
        var gaps = new List<string>();

        if (input.DaThamDinh != true) gaps.Add("Chưa có kết quả thẩm định tín dụng.");
        if (!input.DiemRuiRo.HasValue) gaps.Add("Chưa có điểm rủi ro.");
        if (!input.TyLeNoThuNhap.HasValue) gaps.Add("Chưa có tỷ lệ nợ/thu nhập (DTI).");
        if (input.YeuCauTaiSanBaoDam && input.CoTaiSanBaoDam != true)
            gaps.Add("Sản phẩm yêu cầu tài sản bảo đảm nhưng hồ sơ chưa có dữ liệu tài sản.");

        var policyViolations = failures
            .Where(c => c.Ma is "DTI" or "LTV" or "HAN_MUC" or "KY_HAN" or "TAI_SAN_BAO_DAM")
            .Select(c => c.ChiTiet)
            .ToList();
        var inconsistency = failures.Count > 0 && verdict == "DUYET";
        var status = gaps.Count > 0
            ? "CHUA_DU_DU_LIEU"
            : inconsistency
                ? "KHONG_NHAT_QUAN"
                : failures.Count > 0
                    ? "KHONG_NHAT_QUAN"
                    : warnings.Count > 0
                        ? "CAN_XEM_XET"
                        : "DAT_KIEM_SOAT";

        var questions = new List<string>();
        if (policyViolations.Count > 0) questions.Add("Căn cứ nào cho phép xử lý ngoại lệ chính sách này?");
        if (input.TyLeNoThuNhap is >= TyLeNoThuNhapCanhBao)
            questions.Add("Nguồn thu nhập và khả năng trả nợ đã được xác minh đầy đủ chưa?");
        if (input.CoTaiSanBaoDam == true && input.TyLeVayGiaTriTS is >= LtvCanhBao)
            questions.Add("Có cần bổ sung tài sản bảo đảm hoặc giảm số tiền vay không?");
        if (gaps.Count > 0) questions.Add("Có thể bổ sung bằng chứng còn thiếu trước khi chốt quyết định không?");

        var canClose = status == "DAT_KIEM_SOAT";
        return new DecisionAssuranceResult
        {
            TrangThai = status,
            Nhan = status switch
            {
                "DAT_KIEM_SOAT" => "Đạt kiểm soát",
                "CAN_XEM_XET" => "Cần xem xét",
                "KHONG_NHAT_QUAN" => "Không nhất quán",
                _ => "Chưa đủ dữ liệu"
            },
            MucDo = status == "DAT_KIEM_SOAT" ? "LOW" : status == "CAN_XEM_XET" ? "MEDIUM" : "HIGH",
            CoTheChotQuyetDinh = canClose,
            CanEscalate = failures.Any(c => c.Ma == "HAN_MUC") || inconsistency,
            ViPham = policyViolations,
            KhoangTrongBangChung = gaps,
            CauHoiCanLamRo = questions
        };
    }

    private static ApprovalScenarioValues CalculateScenarioValues(
        ApprovalAdvisorInput baseline,
        decimal amount,
        int term,
        decimal monthlyIncome,
        decimal monthlyExpenses,
        decimal collateralValue,
        decimal annualRatePercent)
    {
        var safeTerm = Math.Max(0, term);
        var safeRate = Math.Max(0m, annualRatePercent) / 100m / 12m;
        var payment = safeTerm <= 0 || amount <= 0
            ? 0m
            : safeRate == 0
                ? Math.Round(amount / safeTerm, 2)
                : Math.Round(amount * safeRate * (decimal)Math.Pow((double)(1m + safeRate), safeTerm)
                    / ((decimal)Math.Pow((double)(1m + safeRate), safeTerm) - 1m), 2);

        var dti = monthlyIncome > 0
            ? Math.Round((payment + Math.Max(0m, monthlyExpenses)) / monthlyIncome, 4)
            : (decimal?)null;
        var ltv = collateralValue > 0
            ? Math.Round(amount / collateralValue, 4)
            : (decimal?)null;

        return new ApprovalScenarioValues
        {
            SoTienDeNghi = amount,
            KyHanThang = term,
            ThuNhapThang = monthlyIncome,
            ChiPhiHangThang = monthlyExpenses,
            GiaTriTaiSanBaoDam = collateralValue,
            LaiSuatNam = annualRatePercent,
            KhoanTraHangThang = payment,
            TyLeNoThuNhap = dti,
            TyLeVayGiaTriTS = ltv
        };
    }

    private static ApprovalAdvisorInput ApplyScenarioToInput(ApprovalAdvisorInput baseline, ApprovalScenarioValues values)
    {
        return new ApprovalAdvisorInput
        {
            SoTienDeNghi = values.SoTienDeNghi,
            KyHanThang = values.KyHanThang,
            DaThamDinh = baseline.DaThamDinh,
            DiemRuiRo = baseline.DiemRuiRo,
            TyLeNoThuNhap = values.TyLeNoThuNhap,
            ThuNhapXacMinh = values.ThuNhapThang,
            ChiPhiHangThang = values.ChiPhiHangThang,
            KhuyenNgh = baseline.KhuyenNgh,
            CoTaiSanBaoDam = baseline.CoTaiSanBaoDam,
            GiaTriTaiSanBaoDam = values.GiaTriTaiSanBaoDam,
            TyLeVayGiaTriTS = values.TyLeVayGiaTriTS,
            BaoHiemConHieuLuc = baseline.BaoHiemConHieuLuc,
            YeuCauTaiSanBaoDam = baseline.YeuCauTaiSanBaoDam,
            HanMucToiDa = baseline.HanMucToiDa,
            KyHanToiThieu = baseline.KyHanToiThieu,
            KyHanToiDa = baseline.KyHanToiDa,
            LaiSuatSanPham = values.LaiSuatNam / 100m,
            MucDoRuiRoKhachHang = baseline.MucDoRuiRoKhachHang,
            HanMucPheDuyet = baseline.HanMucPheDuyet,
            SoNgayCho = baseline.SoNgayCho
        };
    }
}
