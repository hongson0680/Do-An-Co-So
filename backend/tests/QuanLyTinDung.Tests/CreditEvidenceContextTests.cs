using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Tests;

public sealed class CreditEvidenceContextTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly CreditEvidenceContextService _service;

    public CreditEvidenceContextTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"evidence-context-{Guid.NewGuid():N}")
            .Options;
        _db = new AppDbContext(options);
        var advisor = new ApprovalAdvisorService();
        _service = new CreditEvidenceContextService(
            _db,
            advisor,
            new ApprovalPolicyService(new ConfigurationBuilder().Build()));
        Seed();
    }

    [Fact]
    public async Task BuildsContextWithRuleResultAndDecisionAssurance()
    {
        var context = await _service.BuildAsync(User(Roles.ApproverL2, 1), 101);

        Assert.NotNull(context);
        Assert.Equal(101L, context.MaHoSo);
        Assert.Equal("HS-CN01", context.MaHoSoHienThi);
        Assert.Equal("Customer 1", context.TenKhachHang);
        Assert.NotEmpty(context.RuleResult.KiemTra);
        Assert.NotNull(context.DecisionAssurance);
        Assert.Equal(context.RuleResult.DecisionAssurance.TrangThai, context.DecisionAssurance.TrangThai);
        Assert.Contains(context.NguonDuLieu, source => source.Loai == "RULE_ENGINE");
    }

    [Fact]
    public async Task CreditOfficer_CannotBuildContextForAnotherBranch()
    {
        var context = await _service.BuildAsync(User(Roles.CreditOfficer, 1), 202);

        Assert.Null(context);
    }

    [Fact]
    public async Task ContextIncludesDocumentMetadataWithoutReadingFileContent()
    {
        _db.TaiLieuVays.Add(new TaiLieuVay
        {
            MaTaiLieu = 901,
            MaHoSo = 101,
            LoaiTaiLieu = "CCCD",
            TenTapTin = "cccd.pdf",
            DuongDanTapTin = "/documents/cccd.pdf",
            TrangThaiXacMinh = "DA_XAC_MINH",
            PhienBan = 1,
            NgayCapNhat = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();

        var context = await _service.BuildAsync(User(Roles.ApproverL2, 1), 101);

        Assert.NotNull(context);
        var document = Assert.Single(context.TaiLieu);
        Assert.Equal("CCCD", document.LoaiTaiLieu);
        Assert.Equal("cccd.pdf", document.TenTapTin);
        Assert.True(document.CoDuongDanTapTin);
    }

    [Fact]
    public async Task MissingAppraisalProducesDecisionAssuranceThatRequiresReview()
    {
        var context = await _service.BuildAsync(User(Roles.ApproverL2, 1), 101);

        Assert.NotNull(context);
        Assert.Contains(context.RuleResult.KiemTra, check => check.Ma == "THAM_DINH" && check.TrangThai == "FAIL");
        Assert.False(context.DecisionAssurance.CoTheChotQuyetDinh);
        Assert.Contains(context.DecisionAssurance.KhoangTrongBangChung, gap => gap.Contains("thẩm định", StringComparison.OrdinalIgnoreCase));
    }

    private void Seed()
    {
        var branchOne = new ChiNhanh { MaChiNhanh = 1, MaChiNhanhHienThi = "CN01", TenChiNhanh = "Chi nhánh 1" };
        var branchTwo = new ChiNhanh { MaChiNhanh = 2, MaChiNhanhHienThi = "CN02", TenChiNhanh = "Chi nhánh 2" };
        var role = new VaiTro { MaVaiTro = 1, MaVaiTroHienThi = Roles.CreditOfficer, TenVaiTro = "Cán bộ tín dụng" };
        var officerOne = new NguoiDung { MaNguoiDung = 11, TenDangNhap = "officer-1", HoTen = "Officer 1", MaVaiTro = 1, MaChiNhanh = 1, VaiTro = role, ChiNhanh = branchOne };
        var officerTwo = new NguoiDung { MaNguoiDung = 22, TenDangNhap = "officer-2", HoTen = "Officer 2", MaVaiTro = 1, MaChiNhanh = 2, VaiTro = role, ChiNhanh = branchTwo };
        var customerOne = new KhachHang { MaKhachHang = 1, HoTen = "Customer 1", SoGiayTo = "001" };
        var customerTwo = new KhachHang { MaKhachHang = 2, HoTen = "Customer 2", SoGiayTo = "002" };
        var product = new SanPhamVay
        {
            MaSanPham = 301,
            MaSanPhamVay = "SP-TEST",
            TenSanPham = "Sản phẩm kiểm thử",
            TrangThai = "HOAT_DONG",
            HanMucToiThieu = 1,
            HanMucToiDa = 1_000_000_000,
            KyHanToiThieu = 1,
            KyHanToiDa = 120,
            LaiSuat = 0.12m,
            YeuCauTsdb = false
        };
        var loanOne = new HoSoVay { MaHoSo = 101, MaHoSoHienThi = "HS-CN01", MaKhachHang = 1, MaSanPham = 301, MaCanBo = 11, SoTienDeNghi = 100_000_000, KyHanThang = 12, MucDich = "Test", KhachHang = customerOne, CanBo = officerOne, SanPhamVay = product };
        var loanTwo = new HoSoVay { MaHoSo = 202, MaHoSoHienThi = "HS-CN02", MaKhachHang = 2, MaSanPham = 301, MaCanBo = 22, SoTienDeNghi = 100_000_000, KyHanThang = 12, MucDich = "Test", KhachHang = customerTwo, CanBo = officerTwo, SanPhamVay = product };
        _db.ChiNhanhs.AddRange(branchOne, branchTwo);
        _db.VaiTros.Add(role);
        _db.NguoiDungs.AddRange(officerOne, officerTwo);
        _db.KhachHangs.AddRange(customerOne, customerTwo);
        _db.SanPhamVays.Add(product);
        _db.HoSoVays.AddRange(loanOne, loanTwo);
        _db.SaveChanges();
    }

    private static ClaimsPrincipal User(string role, long branchId) => new(
        new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, role), new Claim("branch", branchId.ToString())],
            "Test"));

    public void Dispose() => _db.Dispose();
}
