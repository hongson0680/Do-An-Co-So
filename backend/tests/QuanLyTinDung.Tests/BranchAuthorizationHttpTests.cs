using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Tests;

public sealed class BranchAuthorizationHttpTests : IClassFixture<BranchAuthorizationFactory>
{
    private readonly BranchAuthorizationFactory _factory;
    private readonly Xunit.Abstractions.ITestOutputHelper _output;

    public BranchAuthorizationHttpTests(BranchAuthorizationFactory factory, Xunit.Abstractions.ITestOutputHelper output)
    {
        _factory = factory;
        _output = output;
    }

    [Fact]
    public async Task AnonymousRequest_IsUnauthorized()
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/HoSoVay/101");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task CreditOfficer_CanReadLoanFromOwnBranch()
    {
        using var client = _factory.CreateClientFor(Roles.CreditOfficer, branchId: 1);

        var response = await client.GetAsync("/api/HoSoVay/101");
        _output.WriteLine(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task CreditOfficer_CannotReadLoanFromAnotherBranch()
    {
        using var client = _factory.CreateClientFor(Roles.CreditOfficer, branchId: 1);

        var response = await client.GetAsync("/api/HoSoVay/202");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task CreditOfficer_ListOnlyContainsOwnBranchLoans()
    {
        using var client = _factory.CreateClientFor(Roles.CreditOfficer, branchId: 1);

        var response = await client.GetAsync("/api/HoSoVay?pageNumber=1&pageSize=50");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("HS-CN01", body, StringComparison.Ordinal);
        Assert.DoesNotContain("HS-CN02", body, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreditOfficer_CannotRunIntegrityGateForAnotherBranch()
    {
        using var client = _factory.CreateClientFor(Roles.CreditOfficer, branchId: 1);

        var response = await client.GetAsync("/api/credit-file-integrity/ho-so/202/analysis");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task CentralApprover_CanReadLoanAcrossBranches()
    {
        using var client = _factory.CreateClientFor(Roles.ApproverL2, branchId: 1);

        var response = await client.GetAsync("/api/HoSoVay/202");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task UserWithoutIntegrityRole_IsForbidden()
    {
        using var client = _factory.CreateClientFor(Roles.Accountant, branchId: 1);

        var response = await client.GetAsync("/api/credit-file-integrity/ho-so/101/analysis");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}

public sealed class BranchAuthorizationFactory : WebApplicationFactory<Program>
{
    private readonly InMemoryDatabaseRoot _databaseRoot = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<AppDbContext>();
            services.AddDbContext<AppDbContext>(options =>
                options.UseInMemoryDatabase("branch-http-tests", _databaseRoot));
            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = "Test";
                options.DefaultChallengeScheme = "Test";
            }).AddScheme<AuthenticationSchemeOptions, TestAuthenticationHandler>("Test", _ => { });

            using var provider = services.BuildServiceProvider();
            using var scope = provider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Database.EnsureCreated();
            Seed(db);
        });
    }

    public HttpClient CreateClientFor(string role, long branchId)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Test", $"{role}:{branchId}");
        return client;
    }

    private static void Seed(AppDbContext db)
    {
        if (db.HoSoVays.Any()) return;

        var branchOne = new ChiNhanh { MaChiNhanh = 1, MaChiNhanhHienThi = "CN01", TenChiNhanh = "Chi nhánh 1" };
        var branchTwo = new ChiNhanh { MaChiNhanh = 2, MaChiNhanhHienThi = "CN02", TenChiNhanh = "Chi nhánh 2" };
        var roleOfficer = new VaiTro { MaVaiTro = 1, MaVaiTroHienThi = Roles.CreditOfficer, TenVaiTro = "Cán bộ tín dụng" };
        var roleApprover = new VaiTro { MaVaiTro = 2, MaVaiTroHienThi = Roles.ApproverL2, TenVaiTro = "Phê duyệt cấp 2" };
        var roleAccountant = new VaiTro { MaVaiTro = 3, MaVaiTroHienThi = Roles.Accountant, TenVaiTro = "Kế toán" };
        var officerOne = new NguoiDung { MaNguoiDung = 11, TenDangNhap = "officer-1", HoTen = "Officer 1", MaVaiTro = 1, MaChiNhanh = 1, VaiTro = roleOfficer, ChiNhanh = branchOne };
        var officerTwo = new NguoiDung { MaNguoiDung = 22, TenDangNhap = "officer-2", HoTen = "Officer 2", MaVaiTro = 1, MaChiNhanh = 2, VaiTro = roleOfficer, ChiNhanh = branchTwo };
        var product = new SanPhamVay { MaSanPham = 301, MaSanPhamVay = "SP-TEST", TenSanPham = "Sản phẩm kiểm thử", TrangThai = "HOAT_DONG", HanMucToiThieu = 1, HanMucToiDa = 1_000_000_000, KyHanToiThieu = 1, KyHanToiDa = 120 };
        var customerOne = new KhachHang { MaKhachHang = 1, HoTen = "Customer 1", SoGiayTo = "001" };
        var customerTwo = new KhachHang { MaKhachHang = 2, HoTen = "Customer 2", SoGiayTo = "002" };
        var loanOne = new HoSoVay { MaHoSo = 101, MaHoSoHienThi = "HS-CN01", MaKhachHang = 1, MaSanPham = 301, MaCanBo = 11, SoTienDeNghi = 100_000_000, KyHanThang = 12, KhachHang = customerOne, SanPhamVay = product, CanBo = officerOne, MucDich = "Test" };
        var loanTwo = new HoSoVay { MaHoSo = 202, MaHoSoHienThi = "HS-CN02", MaKhachHang = 2, MaSanPham = 301, MaCanBo = 22, SoTienDeNghi = 100_000_000, KyHanThang = 12, KhachHang = customerTwo, SanPhamVay = product, CanBo = officerTwo, MucDich = "Test" };

        db.ChiNhanhs.AddRange(branchOne, branchTwo);
        db.VaiTros.AddRange(roleOfficer, roleApprover, roleAccountant);
        db.NguoiDungs.AddRange(officerOne, officerTwo);
        db.KhachHangs.AddRange(customerOne, customerTwo);
        db.SanPhamVays.Add(product);
        db.HoSoVays.AddRange(loanOne, loanTwo);
        db.SaveChanges();
    }
}

public sealed class TestAuthenticationHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public TestAuthenticationHandler(
        Microsoft.Extensions.Options.IOptionsMonitor<AuthenticationSchemeOptions> options,
        Microsoft.Extensions.Logging.ILoggerFactory logger,
        System.Text.Encodings.Web.UrlEncoder encoder)
        : base(options, logger, encoder) { }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var header = Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Test ", StringComparison.Ordinal))
            return Task.FromResult(AuthenticateResult.NoResult());

        var parts = header[5..].Split(':', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 2 || !long.TryParse(parts[1], out var branchId))
            return Task.FromResult(AuthenticateResult.Fail("Invalid test identity"));

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "11"),
            new Claim(ClaimTypes.Name, "integration-test"),
            new Claim(ClaimTypes.Role, parts[0]),
            new Claim("branch", branchId.ToString()),
        };
        var identity = new ClaimsIdentity(claims, Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name)));
    }
}
