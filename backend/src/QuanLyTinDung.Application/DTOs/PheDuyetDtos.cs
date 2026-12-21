namespace QuanLyTinDung.Application.DTOs;

/// <summary>
/// Input cho trợ lý quyết định tín dụng. Gom đủ số liệu đã có sẵn trong hệ
/// thống (hồ sơ, thẩm định, tài sản bảo đảm, sản phẩm vay) — không cần
/// bảng hay cột mới trong database.
/// </summary>
public class ApprovalAdvisorInput
{
    public decimal SoTienDeNghi { get; set; }
    public int KyHanThang { get; set; }

    // Thẩm định
    public bool? DaThamDinh { get; set; }
    public decimal? DiemRuiRo { get; set; }
    public decimal? TyLeNoThuNhap { get; set; }
    public decimal? ThuNhapXacMinh { get; set; }
    public decimal? ChiPhiHangThang { get; set; }
    public string? KhuyenNgh { get; set; }

    // Tài sản bảo đảm
    public bool? CoTaiSanBaoDam { get; set; }
    public decimal? GiaTriTaiSanBaoDam { get; set; }
    public decimal? TyLeVayGiaTriTS { get; set; }
    public bool? BaoHiemConHieuLuc { get; set; }

    // Sản phẩm vay
    public bool YeuCauTaiSanBaoDam { get; set; }
    public decimal? HanMucToiDa { get; set; }
    public int? KyHanToiThieu { get; set; }
    public int? KyHanToiDa { get; set; }
    public decimal? LaiSuatSanPham { get; set; }

    // Khách hàng
    public string? MucDoRuiRoKhachHang { get; set; }

    // Hạn mức phê duyệt của vai hiện tại; null = không giới hạn (ADMIN)
    public decimal? HanMucPheDuyet { get; set; }

    // SLA
    public int SoNgayCho { get; set; }
}

/// <summary>Một kiểm tra trong trợ lý quyết định.</summary>
public class ApprovalAdvisorCheck
{
    public string Ma { get; set; } = string.Empty;
    public string Nhan { get; set; } = string.Empty;
    /// <summary>PASS (đạt) | WARN (cần chú ý) | FAIL (vi phạm).</summary>
    public string TrangThai { get; set; } = "PASS";
    public string ChiTiet { get; set; } = string.Empty;
}

/// <summary>Kết quả khuyến nghị của trợ lý quyết định tín dụng.</summary>
public class ApprovalAdvisorResult
{
    /// <summary>DUYET | XEM_XET | TU_CHOI.</summary>
    public string KhangKhuyenDinh { get; set; } = "XEM_XET";
    /// <summary>Độ tin cậy của khuyến nghị (0-100).</summary>
    public int DiemTinDong { get; set; }
    public decimal SoTienDeNghiDuyet { get; set; }
    public decimal? LaiSuatDeNghi { get; set; }
    public string TomTat { get; set; } = string.Empty;
    public List<ApprovalAdvisorCheck> KiemTra { get; set; } = new();

    /// <summary>
    /// Lớp kiểm soát trước khi chốt quyết định. Đây là kết quả deterministic
    /// từ rule engine; không phải quyết định tự động và không gọi Gemini.
    /// </summary>
    public DecisionAssuranceResult DecisionAssurance { get; set; } = new();
}

/// <summary>
/// Decision Assurance Gate: kiểm tra hồ sơ đã đủ bằng chứng và nhất quán
/// với các quy tắc phê duyệt hay chưa.
/// </summary>
public class DecisionAssuranceResult
{
    /// <summary>DAT_KIEM_SOAT | CAN_XEM_XET | KHONG_NHAT_QUAN | CHUA_DU_DU_LIEU.</summary>
    public string TrangThai { get; set; } = "CHUA_DU_DU_LIEU";
    public string Nhan { get; set; } = "Chưa đủ dữ liệu";
    public string MucDo { get; set; } = "HIGH";
    public bool CoTheChotQuyetDinh { get; set; }
    public bool CanEscalate { get; set; }
    public List<string> ViPham { get; set; } = new();
    public List<string> KhoangTrongBangChung { get; set; } = new();
    public List<string> CauHoiCanLamRo { get; set; } = new();
    public string NguonKiemTra { get; set; } = "APPROVAL_ADVISOR_RULE_ENGINE";
}

/// <summary>Các thông số người dùng được phép thay đổi trong mô phỏng.</summary>
public class ApprovalScenarioRequest
{
    public decimal SoTienDeNghi { get; set; }
    public int KyHanThang { get; set; }
    public decimal ThuNhapThang { get; set; }
    public decimal ChiPhiHangThang { get; set; }
    public decimal GiaTriTaiSanBaoDam { get; set; }
    public decimal LaiSuatNam { get; set; }
}

/// <summary>Giá trị tính toán của một phương án tạm thời.</summary>
public class ApprovalScenarioValues
{
    public decimal SoTienDeNghi { get; set; }
    public int KyHanThang { get; set; }
    public decimal ThuNhapThang { get; set; }
    public decimal ChiPhiHangThang { get; set; }
    public decimal GiaTriTaiSanBaoDam { get; set; }
    public decimal LaiSuatNam { get; set; }
    public decimal KhoanTraHangThang { get; set; }
    public decimal? TyLeNoThuNhap { get; set; }
    public decimal? TyLeVayGiaTriTS { get; set; }
}

/// <summary>Kết quả một phương án, gồm chỉ số và khuyến nghị advisor.</summary>
public class ApprovalScenarioResult
{
    public ApprovalScenarioValues GiaTri { get; set; } = new();
    public ApprovalAdvisorResult KhuyenNghi { get; set; } = new();
}

/// <summary>So sánh phương án hiện tại với phương án đang mô phỏng.</summary>
public class ApprovalScenarioComparison
{
    public ApprovalScenarioResult HienTai { get; set; } = new();
    public ApprovalScenarioResult MoPhong { get; set; } = new();
}

/// <summary>Snapshot để mở simulator mà không cho client tự sửa dữ liệu gốc.</summary>
public class ApprovalScenarioSnapshot
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public ApprovalScenarioValues GiaTriHienTai { get; set; } = new();
    public ApprovalAdvisorResult KhuyenNghiHienTai { get; set; } = new();
}
