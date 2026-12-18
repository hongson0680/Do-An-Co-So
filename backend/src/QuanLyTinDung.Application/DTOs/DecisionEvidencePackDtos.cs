namespace QuanLyTinDung.Application.DTOs;

/// <summary>
/// Bộ hồ sơ quyết định (Decision Evidence Pack).
///
/// Gom toàn bộ căn cứ đã lưu trong hệ thống cho một hồ sơ vay, phục vụ
/// phê duyệt, kiểm soát nội bộ và kiểm toán. Chỉ đọc — không ghi bảng nào.
/// </summary>
public class DecisionEvidencePack
{
    public long MaHoSo { get; set; }
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string TenKhachHang { get; set; } = string.Empty;
    public string TenSanPham { get; set; } = string.Empty;
    public decimal SoTienDeNghi { get; set; }
    public int KyHanThang { get; set; }
    public string MucDich { get; set; } = string.Empty;
    public string TrangThai { get; set; } = string.Empty;
    public string TenCanBo { get; set; } = string.Empty;
    public DateTime NgayTao { get; set; }
    public DateTime? NgayNop { get; set; }
    public DateTime NgayCapNhat { get; set; }

    public EvidenceCustomer KhachHang { get; set; } = new();
    public EvidenceAppraisal ThamDinh { get; set; } = new();
    public List<EvidenceCollateral> TaiSanBaoDam { get; set; } = new();
    public EvidenceApproval PhieuDuyet { get; set; } = new();
    public EvidenceContract HopDong { get; set; } = new();
    public List<EvidenceDocument> TaiLieu { get; set; } = new();
    public List<EvidenceAuditEntry> NhatKy { get; set; } = new();
    public EvidenceAdvisorSummary TroLyQuyetDinh { get; set; } = new();

    public DateTime NgayTaoBaoCao { get; set; } = DateTime.Now;
}

public class EvidenceCustomer
{
    public string HoTen { get; set; } = string.Empty;
    public string SoGiayTo { get; set; } = string.Empty;
    public string? GioiTinh { get; set; }
    public DateTime? NgaySinh { get; set; }
    public string? SoDienThoai { get; set; }
    public string? Email { get; set; }
    public string? DiaChi { get; set; }
    public string? NgheNghiep { get; set; }
    public string LoaiKhachHang { get; set; } = string.Empty;
    public string MucDoRuiRo { get; set; } = string.Empty;
}

public class EvidenceAppraisal
{
    public bool DaThamDinh { get; set; }
    public decimal? DiemRuiRo { get; set; }
    public decimal? TyLeNoThuNhap { get; set; }
    public decimal? ThuNhapXacMinh { get; set; }
    public decimal? ChiPhiHangThang { get; set; }
    public string? KhuyenNgh { get; set; }
    public string? GhiChu { get; set; }
    public string? TenThamDinhVien { get; set; }
    public DateTime? NgayThamDinh { get; set; }
}

public class EvidenceCollateral
{
    public string LoaiTaiSan { get; set; } = string.Empty;
    public string? ChuSoHuu { get; set; }
    public string? SoGiayChungNhan { get; set; }
    public decimal GiaTriUocTinh { get; set; }
    public decimal TyLeVayGiaTriTS { get; set; }
    public string? TinhTrangPhapLy { get; set; }
    public DateTime? NgayDinhGia { get; set; }
    public string? DonViDinhGia { get; set; }
    public string? SoHopDongBaoHiem { get; set; }
    public DateTime? NgayHetHanBaoHiem { get; set; }
}

public class EvidenceApproval
{
    public bool CoQuyetDinh { get; set; }
    public string? QuyetDinh { get; set; }
    public decimal? SoTienDuocDuyet { get; set; }
    public decimal? LaiSuatDuocDuyet { get; set; }
    public int? CapPheDuyet { get; set; }
    public string? DieuKienPheDuyet { get; set; }
    public string? LyDoTuChoi { get; set; }
    public string? TenPheDuyet { get; set; }
    public DateTime? NgayPheDuyet { get; set; }
}

public class EvidenceContract
{
    public bool CoHopDong { get; set; }
    public string? SoHopDong { get; set; }
    public decimal TienGoc { get; set; }
    public decimal LaiSuat { get; set; }
    public DateTime? NgayBatDau { get; set; }
    public DateTime? NgayDaoHan { get; set; }
    public DateTime? NgayGiaiNgan { get; set; }
    public decimal? TongPhaiTra { get; set; }
    public string? TrangThai { get; set; }
    public int SoKyTraNo { get; set; }
    public int SoKyDaThanhToan { get; set; }
    public int SoKyQuaHan { get; set; }
    public decimal TongDaThanhToan { get; set; }
}

public class EvidenceDocument
{
    public string LoaiTaiLieu { get; set; } = string.Empty;
    public string TenTapTin { get; set; } = string.Empty;
    public int PhienBan { get; set; }
    public string TrangThaiXacMinh { get; set; } = string.Empty;
    public string? TenNguoiUpload { get; set; }
    public DateTime NgayTao { get; set; }
}

public class EvidenceAuditEntry
{
    public DateTime NgayTao { get; set; }
    public string HanhDong { get; set; } = string.Empty;
    public string TenThucThe { get; set; } = string.Empty;
    public string? TenNguoiDung { get; set; }
    public string? GiaTriCu { get; set; }
    public string? GiaTriMoi { get; set; }
}

/// <summary>
/// Kết quả trợ lý quyết định tín dụng tại thời điểm lập bộ hồ sơ.
/// Đây là phép tính gợi ý, KHÔNG phải quyết định đã lưu.
/// </summary>
public class EvidenceAdvisorSummary
{
    public bool CoKetQua { get; set; }
    public string KhangKhuyenDinh { get; set; } = string.Empty;
    public int DiemTinDong { get; set; }
    public string TomTat { get; set; } = string.Empty;
    public int SoKiemTraDat { get; set; }
    public int SoKiemTraCanhBao { get; set; }
    public int SoKiemTraViPham { get; set; }
}
