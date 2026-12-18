using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Api.Services;

public interface IEvidencePackService
{
    Task<DecisionEvidencePack?> GetAsync(long hoSoId, string? currentRole = null, CancellationToken cancellationToken = default);
}

/// <summary>
/// Loads one immutable decision snapshot. The service intentionally only queries
/// existing entities; preview and PDF endpoints both consume this same snapshot.
/// </summary>
public sealed class EvidencePackService : IEvidencePackService
{
    private readonly AppDbContext _context;
    private readonly IApprovalAdvisorService _advisor;
    private readonly IApprovalPolicyService _approvalPolicy;

    public EvidencePackService(
        AppDbContext context,
        IApprovalAdvisorService advisor,
        IApprovalPolicyService approvalPolicy)
    {
        _context = context;
        _advisor = advisor;
        _approvalPolicy = approvalPolicy;
    }

    public async Task<DecisionEvidencePack?> GetAsync(
        long hoSoId,
        string? currentRole = null,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.Now;
        var hoSo = await _context.HoSoVays
            .AsNoTracking()
            .Include(h => h.KhachHang)
            .Include(h => h.SanPhamVay)
            .Include(h => h.CanBo)
            .FirstOrDefaultAsync(h => h.MaHoSo == hoSoId, cancellationToken);

        if (hoSo == null) return null;

        var appraisal = await _context.ThamDinhTinDungs
            .AsNoTracking()
            .Include(t => t.CanBoThamDinh)
            .Where(t => t.MaHoSo == hoSoId)
            .OrderByDescending(t => t.NgayThamDinh)
            .ThenByDescending(t => t.MaThamDinh)
            .FirstOrDefaultAsync(cancellationToken);

        var approval = await _context.PheDuYets
            .AsNoTracking()
            .Include(p => p.NguoiPheDuyet)
            .Where(p => p.MaHoSo == hoSoId)
            .OrderByDescending(p => p.NgayPheDuyet)
            .ThenByDescending(p => p.MaPheDuyet)
            .FirstOrDefaultAsync(cancellationToken);

        var collateral = await _context.TaiSanDamBaos
            .AsNoTracking()
            .Where(t => t.MaHoSo == hoSoId)
            .OrderByDescending(t => t.MaTaiSan)
            .ToListAsync(cancellationToken);

        var contract = await _context.HopDongVays
            .AsNoTracking()
            .Where(h => h.MaHoSo == hoSoId)
            .OrderByDescending(h => h.NgayTao)
            .ThenByDescending(h => h.MaHopDong)
            .FirstOrDefaultAsync(cancellationToken);

        var documents = await _context.TaiLieuVays
            .AsNoTracking()
            .Include(t => t.NguoiUpload)
            .Where(t => t.MaHoSo == hoSoId)
            .OrderByDescending(t => t.NgayTao)
            .ThenByDescending(t => t.MaTaiLieu)
            .ToListAsync(cancellationToken);

        var schedule = contract == null
            ? []
            : await _context.LichTraNos
                .AsNoTracking()
                .Where(l => l.MaHopDong == contract.MaHopDong)
                .OrderBy(l => l.KyThanhToan)
                .ThenBy(l => l.MaLichTraNo)
                .ToListAsync(cancellationToken);

        var payments = contract == null
            ? []
            : await _context.ThanhToans
                .AsNoTracking()
                .Where(t => t.MaHoSo == hoSoId || t.MaHopDong == contract.MaHopDong)
                .OrderByDescending(t => t.NgayThanhToan)
                .ThenByDescending(t => t.MaThanhToan)
                .ToListAsync(cancellationToken);

        var auditKeys = new[] { hoSo.MaHoSoHienThi, hoSo.MaHoSo.ToString() }
            .Where(k => !string.IsNullOrWhiteSpace(k))
            .Distinct()
            .ToArray();
        var auditRows = await _context.NhatKyHeThongs
            .AsNoTracking()
            .Where(n => n.TenThucThe == AuditEntities.HO_SO_VAY && auditKeys.Contains(n.MaThucThe))
            .OrderBy(n => n.NgayTao)
            .ThenBy(n => n.MaNhatKy)
            .Take(200)
            .ToListAsync(cancellationToken);

        var auditUserIds = auditRows
            .Where(n => n.MaNguoiDung.HasValue)
            .Select(n => n.MaNguoiDung!.Value)
            .Distinct()
            .ToArray();
        var auditUsers = await _context.NguoiDungs
            .AsNoTracking()
            .Where(u => auditUserIds.Contains(u.MaNguoiDung))
            .Select(u => new { u.MaNguoiDung, u.HoTen })
            .ToDictionaryAsync(u => u.MaNguoiDung, u => u.HoTen, cancellationToken);

        var advisorInput = new ApprovalAdvisorInput
        {
            SoTienDeNghi = hoSo.SoTienDeNghi,
            KyHanThang = hoSo.KyHanThang,
            DaThamDinh = appraisal != null,
            DiemRuiRo = appraisal?.DiemRuiRo,
            TyLeNoThuNhap = appraisal?.TyLeNoThuNhap,
            ThuNhapXacMinh = appraisal?.ThuNhapXacMinh,
            ChiPhiHangThang = appraisal?.ChiPhiHangThang,
            KhuyenNgh = appraisal?.KhuyenNgh,
            CoTaiSanBaoDam = collateral.Count > 0,
            GiaTriTaiSanBaoDam = collateral.Count == 0 ? null : collateral.Sum(t => t.GiaTriUocTinh),
            TyLeVayGiaTriTS = collateral.Count == 0 ? null : collateral.Max(t => t.TyLeVayGiaTriTS),
            BaoHiemConHieuLuc = collateral.Count == 0
                ? null
                : collateral.All(t => t.NgayHetHanBaoHiem == null || t.NgayHetHanBaoHiem >= now),
            YeuCauTaiSanBaoDam = hoSo.SanPhamVay?.YeuCauTsdb ?? false,
            HanMucToiDa = hoSo.SanPhamVay?.HanMucToiDa,
            KyHanToiThieu = hoSo.SanPhamVay?.KyHanToiThieu,
            KyHanToiDa = hoSo.SanPhamVay?.KyHanToiDa,
            LaiSuatSanPham = hoSo.SanPhamVay?.LaiSuat,
            MucDoRuiRoKhachHang = hoSo.KhachHang?.MucDoRuiRo.ToString(),
            HanMucPheDuyet = _approvalPolicy.GetLimit(currentRole ?? Roles.Admin),
            SoNgayCho = Math.Max(0, (int)(now - hoSo.NgayTao).TotalDays)
        };
        var advisor = _advisor.Advise(advisorInput);

        return new DecisionEvidencePack
        {
            MaHoSo = hoSo.MaHoSo,
            MaHoSoHienThi = hoSo.MaHoSoHienThi,
            TenKhachHang = hoSo.KhachHang?.HoTen ?? string.Empty,
            TenSanPham = hoSo.SanPhamVay?.TenSanPham ?? string.Empty,
            SoTienDeNghi = hoSo.SoTienDeNghi,
            KyHanThang = hoSo.KyHanThang,
            MucDich = hoSo.MucDich,
            TrangThai = hoSo.TrangThai,
            TenCanBo = hoSo.CanBo?.HoTen ?? string.Empty,
            NgayTao = hoSo.NgayTao,
            NgayNop = hoSo.NgayNop,
            NgayCapNhat = hoSo.NgayCapNhat,
            NgayTaoBaoCao = now,
            KhachHang = hoSo.KhachHang == null ? new() : new EvidenceCustomer
            {
                HoTen = hoSo.KhachHang.HoTen,
                SoGiayTo = MaskIdentity(hoSo.KhachHang.SoGiayTo),
                GioiTinh = hoSo.KhachHang.GioiTinh,
                NgaySinh = hoSo.KhachHang.NgaySinh,
                SoDienThoai = MaskPhone(hoSo.KhachHang.SoDienThoai),
                Email = MaskEmail(hoSo.KhachHang.Email),
                DiaChi = hoSo.KhachHang.DiaChi,
                NgheNghiep = hoSo.KhachHang.NgheNghiep,
                LoaiKhachHang = hoSo.KhachHang.LoaiKhachHang.ToString(),
                MucDoRuiRo = hoSo.KhachHang.MucDoRuiRo.ToString()
            },
            ThamDinh = appraisal == null ? new() : new EvidenceAppraisal
            {
                DaThamDinh = true,
                DiemRuiRo = appraisal.DiemRuiRo,
                TyLeNoThuNhap = appraisal.TyLeNoThuNhap,
                ThuNhapXacMinh = appraisal.ThuNhapXacMinh,
                ChiPhiHangThang = appraisal.ChiPhiHangThang,
                KhuyenNgh = appraisal.KhuyenNgh,
                GhiChu = appraisal.GhiChu,
                TenThamDinhVien = appraisal.CanBoThamDinh?.HoTen,
                NgayThamDinh = appraisal.NgayThamDinh
            },
            TaiSanBaoDam = collateral.Select(t => new EvidenceCollateral
            {
                LoaiTaiSan = t.LoaiTaiSan,
                ChuSoHuu = t.ChuSoHuu,
                SoGiayChungNhan = MaskIdentity(t.SoGiayChungNhan),
                GiaTriUocTinh = t.GiaTriUocTinh,
                TyLeVayGiaTriTS = t.TyLeVayGiaTriTS,
                TinhTrangPhapLy = t.TinhTrangPhapLy,
                NgayDinhGia = t.NgayDinhGia,
                DonViDinhGia = t.DonViDinhGia,
                SoHopDongBaoHiem = MaskIdentity(t.SoHopDongBaoHiem),
                NgayHetHanBaoHiem = t.NgayHetHanBaoHiem
            }).ToList(),
            PhieuDuyet = approval == null ? new() : new EvidenceApproval
            {
                CoQuyetDinh = true,
                QuyetDinh = approval.QuyetDinh,
                SoTienDuocDuyet = approval.SoTienDuocDuyet,
                LaiSuatDuocDuyet = approval.LaiSuatDuocDuyet,
                CapPheDuyet = approval.CapPheDuyet,
                DieuKienPheDuyet = approval.DieuKienPheDuyet,
                LyDoTuChoi = approval.LyDoTuChoi,
                TenPheDuyet = approval.NguoiPheDuyet?.HoTen,
                NgayPheDuyet = approval.NgayPheDuyet
            },
            HopDong = contract == null ? new() : new EvidenceContract
            {
                CoHopDong = true,
                SoHopDong = contract.SoHopDong,
                TienGoc = contract.TienGoc,
                LaiSuat = contract.LaiSuat,
                NgayBatDau = contract.NgayBatDau,
                NgayDaoHan = contract.NgayDaoHan,
                NgayGiaiNgan = contract.NgayGiaiNgan,
                TongPhaiTra = contract.TongPhaiTra,
                TrangThai = contract.TrangThai,
                SoKyTraNo = schedule.Count,
                SoKyDaThanhToan = schedule.Count(l => l.TrangThai == "DA_THANH_TOAN"),
                SoKyQuaHan = schedule.Count(l => l.TrangThai == "QUA_HAN"),
                TongDaThanhToan = payments.Sum(t => t.SoTienDaTra)
            },
            TaiLieu = documents.Select(t => new EvidenceDocument
            {
                LoaiTaiLieu = t.LoaiTaiLieu,
                TenTapTin = t.TenTapTin,
                PhienBan = t.PhienBan,
                TrangThaiXacMinh = t.TrangThaiXacMinh,
                TenNguoiUpload = t.NguoiUpload?.HoTen,
                NgayTao = t.NgayTao
            }).ToList(),
            NhatKy = auditRows.Select(n => new EvidenceAuditEntry
            {
                NgayTao = n.NgayTao,
                HanhDong = n.HanhDong,
                TenThucThe = n.TenThucThe,
                TenNguoiDung = n.MaNguoiDung.HasValue && auditUsers.TryGetValue(n.MaNguoiDung.Value, out var name) ? name : "Hệ thống",
                GiaTriCu = n.GiaTriCu,
                GiaTriMoi = n.GiaTriMoi
            }).ToList(),
            TroLyQuyetDinh = new EvidenceAdvisorSummary
            {
                CoKetQua = true,
                KhangKhuyenDinh = advisor.KhangKhuyenDinh,
                DiemTinDong = advisor.DiemTinDong,
                TomTat = advisor.TomTat,
                SoKiemTraDat = advisor.KiemTra.Count(c => c.TrangThai == "PASS"),
                SoKiemTraCanhBao = advisor.KiemTra.Count(c => c.TrangThai == "WARN"),
                SoKiemTraViPham = advisor.KiemTra.Count(c => c.TrangThai == "FAIL")
            }
        };
    }

    private static string MaskIdentity(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var trimmed = value.Trim();
        return trimmed.Length <= 4 ? new string('•', trimmed.Length) : $"{trimmed[..2]}••••{trimmed[^2..]}";
    }

    private static string? MaskPhone(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return value;
        var trimmed = value.Trim();
        return trimmed.Length <= 4 ? "••••" : $"{trimmed[..Math.Min(3, trimmed.Length)]}••••{trimmed[^2..]}";
    }

    private static string? MaskEmail(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return value;
        var parts = value.Split('@', 2);
        if (parts.Length != 2 || parts[0].Length <= 1) return "••••@" + parts[^1];
        return $"{parts[0][..1]}••••@{parts[1]}";
    }
}
