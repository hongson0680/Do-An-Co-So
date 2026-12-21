using QuanLyTinDung.Application.Services;

namespace QuanLyTinDung.Application.DTOs;

/// <summary>
/// Read-only, branch-scoped evidence context shared by credit AI features.
/// It contains verified structured data and deterministic rule results; it does
/// not contain secrets and cannot persist changes.
/// </summary>
public sealed class CreditEvidenceContext
{
    public long MaHoSo { get; init; }
    public string MaHoSoHienThi { get; init; } = string.Empty;
    public string TenKhachHang { get; init; } = string.Empty;
    public string SoGiayTo { get; init; } = string.Empty;
    public decimal SoTienDeNghi { get; init; }
    public int KyHanThang { get; init; }
    public string MucDich { get; init; } = string.Empty;
    public string? TenSanPham { get; init; }
    public string? MucDoRuiRoKhachHang { get; init; }
    public ApprovalAdvisorInput RuleInput { get; init; } = new();
    public ApprovalAdvisorResult RuleResult { get; init; } = new();
    public DecisionAssuranceResult DecisionAssurance { get; init; } = new();
    public CreditEvidenceAppraisal? ThamDinh { get; init; }
    public CreditEvidenceCollateral? TaiSanBaoDam { get; init; }
    public IReadOnlyList<CreditEvidenceDocument> TaiLieu { get; init; } = Array.Empty<CreditEvidenceDocument>();
    public IReadOnlyList<CreditCopilotSource> NguonDuLieu { get; init; } = Array.Empty<CreditCopilotSource>();
}

public sealed class CreditEvidenceAppraisal
{
    public decimal? DiemRuiRo { get; init; }
    public decimal? TyLeNoThuNhap { get; init; }
    public decimal? ThuNhapXacMinh { get; init; }
    public decimal? ChiPhiHangThang { get; init; }
    public string? KhuyenNgh { get; init; }
    public DateTime? NgayThamDinh { get; init; }
}

public sealed class CreditEvidenceCollateral
{
    public decimal? GiaTriUocTinh { get; init; }
    public decimal? TyLeVayGiaTriTS { get; init; }
    public bool BaoHiemConHieuLuc { get; init; }
}

public sealed class CreditEvidenceDocument
{
    public long MaTaiLieu { get; init; }
    public string LoaiTaiLieu { get; init; } = string.Empty;
    public string TenTapTin { get; init; } = string.Empty;
    public string TrangThaiXacMinh { get; init; } = string.Empty;
    public int PhienBan { get; init; }
    public bool CoDuongDanTapTin { get; init; }
}
