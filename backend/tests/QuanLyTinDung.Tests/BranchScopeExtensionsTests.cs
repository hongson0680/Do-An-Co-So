using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Helpers;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Tests;

/// <summary>
/// Integration-style tests for branch isolation. Uses EF Core InMemory so the
/// actual query expressions used by BranchScopeExtensions are exercised without
/// touching the development SQL Server database.
/// </summary>
public sealed class BranchScopeExtensionsTests : IDisposable
{
    private readonly AppDbContext _db;

    public BranchScopeExtensionsTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"branch-scope-{Guid.NewGuid():N}")
            .Options;

        _db = new AppDbContext(options);
        Seed();
    }

    [Fact]
    public async Task CreditOfficer_OnlySeesLoansFromOwnBranch()
    {
        var branchOneUser = User(Roles.CreditOfficer, branchId: 1);

        var loans = await _db.HoSoVays
            .ScopeToBranch(branchOneUser)
            .Select(loan => loan.MaHoSo)
            .ToListAsync();

        Assert.Equal([101L], loans);
    }

    [Fact]
    public async Task CreditOfficer_CannotAccessLoanFromAnotherBranch()
    {
        var branchOneUser = User(Roles.CreditOfficer, branchId: 1);

        Assert.True(await _db.HoSoVays.CanAccessLoanAsync(branchOneUser, 101));
        Assert.False(await _db.HoSoVays.CanAccessLoanAsync(branchOneUser, 202));
    }

    [Fact]
    public async Task CreditOfficer_CustomerScopeIncludesOnlyCustomersWithOwnBranchLoans()
    {
        var branchOneUser = User(Roles.CreditOfficer, branchId: 1);

        var customerIds = await _db.KhachHangs
            .ScopeCustomersToBranch(branchOneUser)
            .Select(customer => customer.MaKhachHang)
            .ToListAsync();

        Assert.Equal([1L], customerIds);
    }

    [Fact]
    public async Task CreditOfficer_ContractScopeExcludesAnotherBranch()
    {
        var branchOneUser = User(Roles.CreditOfficer, branchId: 1);

        var contractIds = await _db.HopDongVays
            .ScopeContractsToBranch(branchOneUser)
            .Select(contract => contract.MaHopDong)
            .ToListAsync();

        Assert.Equal([501L], contractIds);
    }

    [Fact]
    public async Task CentralRoles_RemainCrossBranchByDesign()
    {
        foreach (var role in new[] { Roles.Admin, Roles.Appraiser, Roles.ApproverL1, Roles.ApproverL2, Roles.Accountant, Roles.ReportViewer })
        {
            var user = User(role, branchId: 1);
            var loanIds = await _db.HoSoVays
                .ScopeToBranch(user)
                .Select(loan => loan.MaHoSo)
                .OrderBy(id => id)
                .ToListAsync();

            Assert.Equal([101L, 202L], loanIds);
        }
    }

    [Fact]
    public async Task CreditOfficer_WithoutBranchClaim_IsNotNarrowedByHelper()
    {
        var user = User(Roles.CreditOfficer, branchId: null);

        var loanIds = await _db.HoSoVays
            .ScopeToBranch(user)
            .Select(loan => loan.MaHoSo)
            .OrderBy(id => id)
            .ToListAsync();

        Assert.Equal([101L, 202L], loanIds);
    }

    private void Seed()
    {
        var branchOne = new ChiNhanh { MaChiNhanh = 1, MaChiNhanhHienThi = "CN01", TenChiNhanh = "Chi nhánh 1" };
        var branchTwo = new ChiNhanh { MaChiNhanh = 2, MaChiNhanhHienThi = "CN02", TenChiNhanh = "Chi nhánh 2" };
        var role = new VaiTro { MaVaiTro = 1, MaVaiTroHienThi = Roles.CreditOfficer, TenVaiTro = "Cán bộ tín dụng" };
        var officerOne = new NguoiDung { MaNguoiDung = 11, TenDangNhap = "officer-1", HoTen = "Officer 1", MaVaiTro = role.MaVaiTro, MaChiNhanh = branchOne.MaChiNhanh, VaiTro = role, ChiNhanh = branchOne };
        var officerTwo = new NguoiDung { MaNguoiDung = 22, TenDangNhap = "officer-2", HoTen = "Officer 2", MaVaiTro = role.MaVaiTro, MaChiNhanh = branchTwo.MaChiNhanh, VaiTro = role, ChiNhanh = branchTwo };
        var customerOne = new KhachHang { MaKhachHang = 1, HoTen = "Customer 1", SoGiayTo = "001", HoSoVays = new List<HoSoVay>() };
        var customerTwo = new KhachHang { MaKhachHang = 2, HoTen = "Customer 2", SoGiayTo = "002", HoSoVays = new List<HoSoVay>() };
        var loanOne = new HoSoVay { MaHoSo = 101, MaKhachHang = 1, MaCanBo = 11, KhachHang = customerOne, CanBo = officerOne, MaHoSoHienThi = "HS-CN01", MucDich = "Test" };
        var loanTwo = new HoSoVay { MaHoSo = 202, MaKhachHang = 2, MaCanBo = 22, KhachHang = customerTwo, CanBo = officerTwo, MaHoSoHienThi = "HS-CN02", MucDich = "Test" };
        var contractOne = new HopDongVay { MaHopDong = 501, MaHoSo = loanOne.MaHoSo, HoSoVay = loanOne, SoHopDong = "HD-CN01" };
        var contractTwo = new HopDongVay { MaHopDong = 502, MaHoSo = loanTwo.MaHoSo, HoSoVay = loanTwo, SoHopDong = "HD-CN02" };

        _db.ChiNhanhs.AddRange(branchOne, branchTwo);
        _db.VaiTros.Add(role);
        _db.NguoiDungs.AddRange(officerOne, officerTwo);
        _db.KhachHangs.AddRange(customerOne, customerTwo);
        _db.HoSoVays.AddRange(loanOne, loanTwo);
        _db.HopDongVays.AddRange(contractOne, contractTwo);
        _db.SaveChanges();
    }

    private static ClaimsPrincipal User(string role, long? branchId)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Role, role),
            new(ClaimTypes.NameIdentifier, "11"),
        };
        if (branchId.HasValue)
            claims.Add(new Claim("branch", branchId.Value.ToString()));

        return new ClaimsPrincipal(new ClaimsIdentity(claims, authenticationType: "Test"));
    }

    public void Dispose() => _db.Dispose();
}
