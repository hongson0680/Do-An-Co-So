using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;

namespace QuanLyTinDung.Tests;

public class CreditPolicyLabServiceTests
{
    private readonly CreditPolicyLabService _service = new();

    [Fact]
    public void NguongMoi_NoiDieuKien_ChuyenTuXemXetSangDuyet()
    {
        var result = _service.Analyze(new CreditPolicyLabRequest
        {
            DtiCanhBao = 0.50m,
            DtiTuChoi = 0.70m,
            LtvCanhBao = 0.80m,
            LtvToiDa = 0.90m,
            HanMucL1 = 700_000_000m
        }, new[]
        {
            new CreditPolicyLabInput { MaHoSo = 1, MaHoSoHienThi = "HS-001", TenKhachHang = "KH", SoTienDeNghi = 400_000_000m, Dti = 0.45m, Ltv = 0.70m }
        });

        Assert.Equal(1, result.SoHoSoCaiThien);
        Assert.Equal("XEM_XET", result.HoSoThayDoi[0].KetQuaHienTai);
        Assert.Equal("DUYET", result.HoSoThayDoi[0].KetQuaMoPhong);
    }

    [Fact]
    public void NguongMoi_SietDieuKien_ChuyenTuDuyetSangTuChoi()
    {
        var result = _service.Analyze(new CreditPolicyLabRequest
        {
            DtiCanhBao = 0.30m,
            DtiTuChoi = 0.35m,
            LtvCanhBao = 0.60m,
            LtvToiDa = 0.65m,
            HanMucL1 = 100_000_000m
        }, new[]
        {
            new CreditPolicyLabInput { MaHoSo = 2, MaHoSoHienThi = "HS-002", TenKhachHang = "KH", SoTienDeNghi = 200_000_000m, Dti = 0.32m, Ltv = 0.60m }
        });

        Assert.Equal(1, result.SoHoSoXauDi);
        Assert.Equal("DUYET", result.HoSoThayDoi[0].KetQuaHienTai);
        Assert.Equal("TU_CHOI", result.HoSoThayDoi[0].KetQuaMoPhong);
    }

    [Fact]
    public void ThieuChiSo_KhongBiTaoKetQuaGia()
    {
        var result = _service.Analyze(new CreditPolicyLabRequest(), new[]
        {
            new CreditPolicyLabInput { MaHoSo = 3, MaHoSoHienThi = "HS-003", TenKhachHang = "KH", SoTienDeNghi = 100_000_000m }
        });

        Assert.Equal(0, result.SoHoSoDuDuLieu);
        Assert.Empty(result.HoSoThayDoi);
    }

    [Fact]
    public void NguongKhongHopLe_BiTuChoi()
    {
        Assert.Throws<ArgumentException>(() => _service.Analyze(new CreditPolicyLabRequest
        {
            DtiCanhBao = 0.70m,
            DtiTuChoi = 0.60m
        }, Array.Empty<CreditPolicyLabInput>()));
    }
}
