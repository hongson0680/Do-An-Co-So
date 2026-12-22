namespace QuanLyTinDung.Application.DTOs;

public class DashboardDto
{
    public int TongKhachHang { get; set; }
    public int TongHoSoVay { get; set; }
    public int TongHopDong { get; set; }
    public decimal TongGiaiNgan { get; set; }
    public int HoSoMoi { get; set; }
    public int HoSoDangXyLy { get; set; }
    public int HoSoDaDuyet { get; set; }
    public int HoSoTuChoi { get; set; }
    public decimal TienGiaiNganThangNay { get; set; }
    public decimal TiLeQuaHan { get; set; }
}

public record RiskHeatmapItem(
    string ChiNhanh,
    string TrangThai,
    int SoLuong,
    decimal TongNo,
    RiskLevel Level
);

public enum RiskLevel
{
    Low = 0,
    Medium = 1,
    High = 2,
    Critical = 3
}

public class ChartDataDto
{
    public string Label { get; set; } = string.Empty;
    public decimal Value { get; set; }
}

public class TopKhachHangDto
{
    public long MaKhachHang { get; set; }
    public string TenKh { get; set; } = string.Empty;
    public string SoGiayTo { get; set; } = string.Empty;
    public decimal TongVay { get; set; }
    public int SoHopDong { get; set; }
}

public class HoSoTheoTrangThaiDto
{
    public string TrangThai { get; set; } = string.Empty;
    public int SoLuong { get; set; }
    public decimal TongTien { get; set; }
}

public static class PortfolioStressScenarioTypes
{
    public const string IncomeDrop = "THU_NHAP_GIAM";
    public const string CollateralDrop = "TSDB_GIAM";
    public const string RateIncrease = "LAI_SUAT_TANG";
}

public class PortfolioStressRequest
{
    public string KichBan { get; set; } = PortfolioStressScenarioTypes.IncomeDrop;
    public decimal MucDoPhanTram { get; set; } = 20m;
}

public class PortfolioStressInput
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public string ChiNhanh { get; set; } = string.Empty;
    public decimal SoTien { get; set; }
    public int KyHanThang { get; set; }
    public decimal? LaiSuatNam { get; set; }
    public decimal? ThuNhapThang { get; set; }
    public decimal? ChiPhiThang { get; set; }
    public decimal? GiaTriTaiSan { get; set; }
    public string TrangThai { get; set; } = string.Empty;
}

public class PortfolioStressResult
{
    public string KichBan { get; set; } = string.Empty;
    public string TenKichBan { get; set; } = string.Empty;
    public decimal MucDoPhanTram { get; set; }
    public int TongHoSoPhanTich { get; set; }
    public int SoHoSoDuDuLieu { get; set; }
    public int SoHoSoBiAnhHuong { get; set; }
    public decimal TongDuNoPhanTich { get; set; }
    public decimal TongDuNoBiAnhHuong { get; set; }
    public decimal? DtiTrungBinhTruoc { get; set; }
    public decimal? DtiTrungBinhSau { get; set; }
    public decimal? LtvTrungBinhTruoc { get; set; }
    public decimal? LtvTrungBinhSau { get; set; }
    public List<PortfolioStressLoan> HoSoBiAnhHuong { get; set; } = new();
    public List<PortfolioStressBranch> TheoChiNhanh { get; set; } = new();
}

public class PortfolioStressLoan
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public string ChiNhanh { get; set; } = string.Empty;
    public decimal SoTien { get; set; }
    public string ChiSo { get; set; } = string.Empty;
    public decimal GiaTriTruoc { get; set; }
    public decimal GiaTriSau { get; set; }
    public string MucDo { get; set; } = string.Empty;
    public string LyDo { get; set; } = string.Empty;
}

public class PortfolioStressBranch
{
    public string ChiNhanh { get; set; } = string.Empty;
    public int SoHoSoBiAnhHuong { get; set; }
    public decimal DuNoBiAnhHuong { get; set; }
}

public class PortfolioStressRiskBriefResult
{
    public string KichBan { get; set; } = string.Empty;
    public string TenKichBan { get; set; } = string.Empty;
    public decimal MucDoPhanTram { get; set; }
    public string NguonPhanTich { get; set; } = "RULE_ENGINE_FALLBACK";
    public bool AiEnabled { get; set; }
    public CreditAnalysisMetadata Metadata { get; set; } = new();
    public string TomTat { get; set; } = string.Empty;
    public List<string> UuTienRasoat { get; set; } = new();
    public List<PortfolioStressRiskBriefBranch> ChiNhanhCanChuY { get; set; } = new();
    public List<string> CauHoiQuanTri { get; set; } = new();
}

public class PortfolioStressRiskBriefBranch
{
    public string ChiNhanh { get; set; } = string.Empty;
    public string NhanDinh { get; set; } = string.Empty;
    public string MucDo { get; set; } = "CAN_XEM_XET";
}

public class CreditPolicyLabRequest
{
    public decimal DtiCanhBao { get; set; } = 0.40m;
    public decimal DtiTuChoi { get; set; } = 0.60m;
    public decimal LtvCanhBao { get; set; } = 0.75m;
    public decimal LtvToiDa { get; set; } = 0.85m;
    public decimal HanMucL1 { get; set; } = 500_000_000m;
}

public class CreditPolicyLabInput
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public string ChiNhanh { get; set; } = string.Empty;
    public decimal SoTienDeNghi { get; set; }
    public decimal? Dti { get; set; }
    public decimal? Ltv { get; set; }
    public decimal? DiemRuiRo { get; set; }
    public string TrangThai { get; set; } = string.Empty;
}

public class CreditPolicyLabResult
{
    public CreditPolicyLabRequest ChinhSachHienTai { get; set; } = new();
    public CreditPolicyLabRequest ChinhSachMoPhong { get; set; } = new();
    public int TongHoSoPhanTich { get; set; }
    public int SoHoSoDuDuLieu { get; set; }
    public int SoHoSoThayDoi { get; set; }
    public int SoHoSoCaiThien { get; set; }
    public int SoHoSoXauDi { get; set; }
    public decimal TongDuNoThayDoi { get; set; }
    public List<CreditPolicyLabLoan> HoSoThayDoi { get; set; } = new();
}

public class CreditPolicyLabLoan
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public string ChiNhanh { get; set; } = string.Empty;
    public decimal SoTienDeNghi { get; set; }
    public string KetQuaHienTai { get; set; } = string.Empty;
    public string KetQuaMoPhong { get; set; } = string.Empty;
    public string LyDoThayDoi { get; set; } = string.Empty;
    public string ChiTiet { get; set; } = string.Empty;
}
