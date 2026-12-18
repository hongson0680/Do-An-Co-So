using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;

namespace QuanLyTinDung.Tests;

/// <summary>
/// Test trợ lý quyết định tín dụng (Smart Approval Assistant).
///
/// Logic là hàm thuần nên test được không cần SQL Server:
/// - Hồ sơ đạt → khuyến nghị DUYET
/// - Vi phạm chặn (chưa thẩm định, vượt hạn mức, thiếu TSBĐ) → TU_CHOI
/// - Cảnh báo mềm (điểm rủi ro cao, DTI cao) → XEM_XET
/// </summary>
public class ApprovalAdvisorServiceTests
{
    private readonly ApprovalAdvisorService _service = new();

    private static ApprovalAdvisorInput BaseInput() => new()
    {
        SoTienDeNghi = 200_000_000m,
        KyHanThang = 24,
        DaThamDinh = true,
        DiemRuiRo = 20m,
        TyLeNoThuNhap = 0.30m,
        ThuNhapXacMinh = 30_000_000m,
        KhuyenNgh = "DE_NGHI_DUYET",
        CoTaiSanBaoDam = true,
        GiaTriTaiSanBaoDam = 500_000_000m,
        TyLeVayGiaTriTS = 0.7m,
        BaoHiemConHieuLuc = true,
        YeuCauTaiSanBaoDam = true,
        HanMucToiDa = 1_000_000_000m,
        KyHanToiThieu = 6,
        KyHanToiDa = 60,
        LaiSuatSanPham = 0.12m,
        HanMucPheDuyet = 500_000_000m,
        SoNgayCho = 1
    };

    [Fact]
    public void HoSoDatYeuCau_KhuyenNghiDuyet()
    {
        var result = _service.Advise(BaseInput());

        Assert.Equal("DUYET", result.KhangKhuyenDinh);
        Assert.Equal(200_000_000m, result.SoTienDeNghiDuyet);
        Assert.DoesNotContain(result.KiemTra, c => c.TrangThai == "FAIL");
    }

    [Fact]
    public void ChuaThamDinh_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.DaThamDinh = false;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "THAM_DINH" && c.TrangThai == "FAIL");
        Assert.Equal(0m, result.SoTienDeNghiDuyet);
    }

    [Fact]
    public void VuotHanMucPheDuyet_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.SoTienDeNghi = 900_000_000m;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        var check = Assert.Single(result.KiemTra, c => c.Ma == "HAN_MUC");
        Assert.Equal("FAIL", check.TrangThai);
    }

    [Fact]
    public void SanPhamYeuCauTaiSanBaoDam_NhungHoSoKhongCo_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.CoTaiSanBaoDam = false;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "TAI_SAN_BAO_DAM" && c.TrangThai == "FAIL");
    }

    [Fact]
    public void DiemRuiRoCao_KhuyenNghiXemXet()
    {
        var input = BaseInput();
        input.DiemRuiRo = 50m;

        var result = _service.Advise(input);

        Assert.Equal("XEM_XET", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "DIEM_RUI_RO" && c.TrangThai == "WARN");
    }

    [Fact]
    public void DiemRuiRoRatCao_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.DiemRuiRo = 75m;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "DIEM_RUI_RO" && c.TrangThai == "FAIL");
    }

    [Fact]
    public void DTI_VuotNguong_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.TyLeNoThuNhap = 0.65m;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "DTI" && c.TrangThai == "FAIL");
    }

    [Fact]
    public void LTVThucTe_VuotNguong_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        // 200tr vay trên tài sản 200tr → LTV 100% > 85%
        input.GiaTriTaiSanBaoDam = 200_000_000m;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "LTV" && c.TrangThai == "FAIL");
    }

    [Fact]
    public void BaoHiemHetHan_ChiCanhBaoKhongChan()
    {
        var input = BaseInput();
        input.BaoHiemConHieuLuc = false;

        var result = _service.Advise(input);

        Assert.Equal("XEM_XET", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "BAO_HIEM" && c.TrangThai == "WARN");
    }

    [Fact]
    public void KyHanNgoaiSanPham_KhuyenNghiTuChoi()
    {
        var input = BaseInput();
        input.KyHanThang = 3;

        var result = _service.Advise(input);

        Assert.Equal("TU_CHOI", result.KhangKhuyenDinh);
        Assert.Contains(result.KiemTra, c => c.Ma == "KY_HAN" && c.TrangThai == "FAIL");
    }

    [Fact]
    public void AdminKhongGioiHan_KhongCoKiemTraHanMuc()
    {
        var input = BaseInput();
        // Số tiền vượt hạn mức L1 (500tr) nhưng ADMIN không giới hạn.
        // Tài sản bảo đảm tăng tương ứng để không vướng kiểm tra LTV.
        input.SoTienDeNghi = 5_000_000_000m;
        input.GiaTriTaiSanBaoDam = 10_000_000_000m;
        input.HanMucPheDuyet = null; // ADMIN

        var result = _service.Advise(input);

        Assert.DoesNotContain(result.KiemTra, c => c.Ma == "HAN_MUC");
        Assert.Equal("DUYET", result.KhangKhuyenDinh);
    }

    [Fact]
    public void DiemTinDong_LuonTrongKhoang0Den100()
    {
        var input = BaseInput();
        input.DiemRuiRo = 95m;
        input.TyLeNoThuNhap = 0.9m;
        input.CoTaiSanBaoDam = false;
        input.SoTienDeNghi = 9_000_000_000m;
        input.HanMucPheDuyet = 500_000_000m;

        var result = _service.Advise(input);

        Assert.InRange(result.DiemTinDong, 0, 100);
    }

    [Fact]
    public void MoPhong_TangKhoanVay_LtvVaDtiTang()
    {
        var baseline = BaseInput();
        baseline.ThuNhapXacMinh = 30_000_000m;
        baseline.ChiPhiHangThang = 5_000_000m;
        baseline.LaiSuatSanPham = 0.12m;

        var result = _service.AdviseScenario(baseline, new ApprovalScenarioRequest
        {
            SoTienDeNghi = 400_000_000m,
            KyHanThang = 24,
            ThuNhapThang = 30_000_000m,
            ChiPhiHangThang = 5_000_000m,
            GiaTriTaiSanBaoDam = 500_000_000m,
            LaiSuatNam = 12m
        });

        Assert.True(result.MoPhong.GiaTri.KhoanTraHangThang > result.HienTai.GiaTri.KhoanTraHangThang);
        Assert.True(result.MoPhong.GiaTri.TyLeNoThuNhap > result.HienTai.GiaTri.TyLeNoThuNhap);
        Assert.True(result.MoPhong.GiaTri.TyLeVayGiaTriTS > result.HienTai.GiaTri.TyLeVayGiaTriTS);
    }

    [Fact]
    public void MoPhong_GiamKhoanVay_CoTheCaiThienKhuyenNghi()
    {
        var baseline = BaseInput();
        baseline.SoTienDeNghi = 700_000_000m;
        baseline.GiaTriTaiSanBaoDam = 500_000_000m;
        baseline.HanMucPheDuyet = null;
        baseline.ThuNhapXacMinh = 30_000_000m;
        baseline.ChiPhiHangThang = 5_000_000m;

        var result = _service.AdviseScenario(baseline, new ApprovalScenarioRequest
        {
            SoTienDeNghi = 200_000_000m,
            KyHanThang = 24,
            ThuNhapThang = 30_000_000m,
            ChiPhiHangThang = 5_000_000m,
            GiaTriTaiSanBaoDam = 500_000_000m,
            LaiSuatNam = 12m
        });

        Assert.Equal("TU_CHOI", result.HienTai.KhuyenNghi.KhangKhuyenDinh);
        Assert.NotEqual("TU_CHOI", result.MoPhong.KhuyenNghi.KhangKhuyenDinh);
    }

    [Fact]
    public void MoPhong_KhongCoThuNhap_DtiKhongBiChiaChoKhong()
    {
        var baseline = BaseInput();

        var result = _service.AdviseScenario(baseline, new ApprovalScenarioRequest
        {
            SoTienDeNghi = 200_000_000m,
            KyHanThang = 24,
            ThuNhapThang = 0m,
            ChiPhiHangThang = 5_000_000m,
            GiaTriTaiSanBaoDam = 500_000_000m,
            LaiSuatNam = 12m
        });

        Assert.Null(result.MoPhong.GiaTri.TyLeNoThuNhap);
        Assert.Contains(result.MoPhong.KhuyenNghi.KiemTra, c => c.Ma == "THAM_DINH");
    }
}
