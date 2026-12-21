namespace QuanLyTinDung.Application.DTOs;

public sealed class CreditFileIntegrityResult
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public int DiemSanSang { get; set; }
    public string TrangThai { get; set; } = "CAN_BO_SUNG";
    public string NguonPhanTich { get; set; } = "RULE_ENGINE_FALLBACK";
    public bool GeminiEnabled { get; set; }
    public CreditAnalysisMetadata Metadata { get; set; } = new();
    public DecisionAssuranceResult DecisionAssurance { get; set; } = new();
    public bool CanNguoiDungXemXet { get; set; } = true;
    public string TomTat { get; set; } = string.Empty;
    public List<IntegrityCheck> KiemTra { get; set; } = new();
    public List<IntegrityIssue> VanDe { get; set; } = new();
    public List<string> HanhDongDeXuat { get; set; } = new();
    public List<IntegrityDocument> TaiLieu { get; set; } = new();
    public List<CreditCopilotSource> NguonDuLieu { get; set; } = new();
    public DateTime GeneratedAt { get; set; }
}

public sealed class IntegrityCheck
{
    public string Ma { get; set; } = string.Empty;
    public string Nhan { get; set; } = string.Empty;
    public string TrangThai { get; set; } = "WARN";
    public string ChiTiet { get; set; } = string.Empty;
}

public sealed class IntegrityIssue
{
    public string Ma { get; set; } = string.Empty;
    public string TieuDe { get; set; } = string.Empty;
    public string ChiTiet { get; set; } = string.Empty;
    public string MucDo { get; set; } = "WARN";
    public string? HanhDong { get; set; }
}

public sealed class IntegrityDocument
{
    public long MaTaiLieu { get; set; }
    public string LoaiTaiLieu { get; set; } = string.Empty;
    public string TenTapTin { get; set; } = string.Empty;
    public int PhienBan { get; set; }
    public string TrangThaiXacMinh { get; set; } = string.Empty;
    public bool DuongDanHopLe { get; set; }
}
