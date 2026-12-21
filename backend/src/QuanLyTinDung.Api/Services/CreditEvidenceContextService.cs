using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Api.Helpers;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Api.Services;

public interface ICreditEvidenceContextService
{
    Task<CreditEvidenceContext?> BuildAsync(
        ClaimsPrincipal user,
        long hoSoId,
        string? role = null,
        CancellationToken cancellationToken = default);
}

/// <summary>
/// Builds the single read-only evidence context shared by credit AI features.
/// Authorization is applied before materializing the loan, and no data is saved.
/// </summary>
public sealed class CreditEvidenceContextService : ICreditEvidenceContextService
{
    private readonly AppDbContext _context;
    private readonly IApprovalAdvisorService _advisor;
    private readonly IApprovalPolicyService _approvalPolicy;

    public CreditEvidenceContextService(
        AppDbContext context,
        IApprovalAdvisorService advisor,
        IApprovalPolicyService approvalPolicy)
    {
        _context = context;
        _advisor = advisor;
        _approvalPolicy = approvalPolicy;
    }

    public async Task<CreditEvidenceContext?> BuildAsync(
        ClaimsPrincipal user,
        long hoSoId,
        string? role = null,
        CancellationToken cancellationToken = default)
    {
        var effectiveRole = role ?? user.CurrentRole() ?? string.Empty;
        var loan = await _context.HoSoVays
            .ScopeToBranch(user)
            .AsNoTracking()
            .Include(x => x.KhachHang)
            .Include(x => x.SanPhamVay)
            .FirstOrDefaultAsync(x => x.MaHoSo == hoSoId, cancellationToken);
        if (loan == null) return null;

        var appraisal = await _context.ThamDinhTinDungs
            .AsNoTracking()
            .Where(x => x.MaHoSo == hoSoId)
            .OrderByDescending(x => x.NgayThamDinh)
            .FirstOrDefaultAsync(cancellationToken);
        var collateral = await _context.TaiSanDamBaos
            .AsNoTracking()
            .Where(x => x.MaHoSo == hoSoId)
            .OrderByDescending(x => x.MaTaiSan)
            .FirstOrDefaultAsync(cancellationToken);
        var documents = await _context.TaiLieuVays
            .AsNoTracking()
            .Where(x => x.MaHoSo == hoSoId)
            .OrderByDescending(x => x.NgayCapNhat)
            .ToListAsync(cancellationToken);

        var input = new ApprovalAdvisorInput
        {
            SoTienDeNghi = loan.SoTienDeNghi,
            KyHanThang = loan.KyHanThang,
            DaThamDinh = appraisal != null,
            DiemRuiRo = appraisal?.DiemRuiRo,
            TyLeNoThuNhap = appraisal?.TyLeNoThuNhap,
            ThuNhapXacMinh = appraisal?.ThuNhapXacMinh,
            ChiPhiHangThang = appraisal?.ChiPhiHangThang,
            KhuyenNgh = appraisal?.KhuyenNgh,
            CoTaiSanBaoDam = collateral != null,
            GiaTriTaiSanBaoDam = collateral?.GiaTriUocTinh,
            TyLeVayGiaTriTS = collateral?.TyLeVayGiaTriTS,
            BaoHiemConHieuLuc = collateral == null || collateral.NgayHetHanBaoHiem == null || collateral.NgayHetHanBaoHiem >= DateTime.Now,
            YeuCauTaiSanBaoDam = loan.SanPhamVay?.YeuCauTsdb ?? false,
            HanMucToiDa = loan.SanPhamVay?.HanMucToiDa,
            KyHanToiThieu = loan.SanPhamVay?.KyHanToiThieu,
            KyHanToiDa = loan.SanPhamVay?.KyHanToiDa,
            LaiSuatSanPham = loan.SanPhamVay?.LaiSuat,
            MucDoRuiRoKhachHang = loan.KhachHang?.MucDoRuiRo.ToString(),
            HanMucPheDuyet = _approvalPolicy.GetLimit(effectiveRole),
            SoNgayCho = Math.Max(0, (int)(DateTime.Now - loan.NgayTao).TotalDays)
        };

        var ruleResult = _advisor.Advise(input);
        return new CreditEvidenceContext
        {
            MaHoSo = loan.MaHoSo,
            MaHoSoHienThi = loan.MaHoSoHienThi,
            TenKhachHang = loan.KhachHang?.HoTen ?? string.Empty,
            SoGiayTo = loan.KhachHang?.SoGiayTo ?? string.Empty,
            SoTienDeNghi = loan.SoTienDeNghi,
            KyHanThang = loan.KyHanThang,
            MucDich = loan.MucDich,
            TenSanPham = loan.SanPhamVay?.TenSanPham,
            MucDoRuiRoKhachHang = loan.KhachHang?.MucDoRuiRo.ToString(),
            RuleInput = input,
            RuleResult = ruleResult,
            DecisionAssurance = ruleResult.DecisionAssurance,
            ThamDinh = appraisal == null ? null : new CreditEvidenceAppraisal
            {
                DiemRuiRo = appraisal.DiemRuiRo,
                TyLeNoThuNhap = appraisal.TyLeNoThuNhap,
                ThuNhapXacMinh = appraisal.ThuNhapXacMinh,
                ChiPhiHangThang = appraisal.ChiPhiHangThang,
                KhuyenNgh = appraisal.KhuyenNgh,
                NgayThamDinh = appraisal.NgayThamDinh
            },
            TaiSanBaoDam = collateral == null ? null : new CreditEvidenceCollateral
            {
                GiaTriUocTinh = collateral.GiaTriUocTinh,
                TyLeVayGiaTriTS = collateral.TyLeVayGiaTriTS,
                BaoHiemConHieuLuc = input.BaoHiemConHieuLuc == true
            },
            TaiLieu = documents.Select(x => new CreditEvidenceDocument
            {
                MaTaiLieu = x.MaTaiLieu,
                LoaiTaiLieu = x.LoaiTaiLieu,
                TenTapTin = x.TenTapTin,
                TrangThaiXacMinh = x.TrangThaiXacMinh,
                PhienBan = x.PhienBan,
                CoDuongDanTapTin = !string.IsNullOrWhiteSpace(x.DuongDanTapTin)
            }).ToList(),
            NguonDuLieu = new List<CreditCopilotSource>
            {
                new() { Loai = "HỒ_SƠ_VAY", MoTa = "Hồ sơ vay và khách hàng đã được giới hạn theo quyền truy cập." },
                new() { Loai = "THẨM_ĐỊNH", MoTa = appraisal == null ? "Chưa có bản ghi thẩm định." : "Kết quả thẩm định mới nhất." },
                new() { Loai = "TÀI_SẢN_BẢO_ĐẢM", MoTa = collateral == null ? "Chưa có tài sản bảo đảm." : "Tài sản bảo đảm mới nhất." },
                new() { Loai = "TÀI_LIỆU_VAY", MoTa = $"Metadata của {documents.Count} tài liệu liên kết; chưa đọc nội dung tệp." },
                new() { Loai = "RULE_ENGINE", MoTa = "ApprovalAdvisorService tạo kết quả deterministic." }
            }
        };
    }
}
