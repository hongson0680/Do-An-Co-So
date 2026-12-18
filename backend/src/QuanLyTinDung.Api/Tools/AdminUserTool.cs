using System.Text;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Api.Tools;

/// <summary>
/// CLI tạo tài khoản admin khi DB chưa có user nào (vòng khởi động đầu tiên).
///
/// Vì sao cần: DB mới → 0 user → không ai đăng nhập được → không tạo được
/// tài khoản qua API (gà trước trứng trước). Công cụ này chạy trực tiếp
/// với DbContext, không cần token.
///
/// Cách dùng (từ thư mục backend/src/QuanLyTinDung.Api):
///   dotnet run --project . -- create-admin
///
/// Mật khẩu được nhập tương tác (không hiện trên màn hình) hoặc truyền qua
/// tham số --password (tiện cho script/CI, kém an toàn hơn).
/// </summary>
public static class AdminUserTool
{
    public static async Task<int> RunAsync(string[] args, AppDbContext context)
    {
        var tenDangNhap = GetArg(args, "--username") ?? "admin";
        var hoTen = GetArg(args, "--name") ?? "Quản trị viên";
        var matKhau = GetArg(args, "--password")
                     ?? ReadPasswordInteractive("Nhập mật khẩu cho admin: ");

        if (args.Contains("reset-password", StringComparer.OrdinalIgnoreCase))
            return await ResetPasswordAsync(tenDangNhap, matKhau, context);

        if (string.IsNullOrWhiteSpace(matKhau))
        {
            Console.WriteLine("Mật khẩu rỗng — hủy.");
            return 1;
        }

        if (matKhau.Length < 8)
        {
            Console.WriteLine("Mật khẩu phải có ít nhất 8 ký tự.");
            return 1;
        }

        if (await context.NguoiDungs.AnyAsync(u => u.TenDangNhap == tenDangNhap))
        {
            Console.WriteLine($"Tài khoản '{tenDangNhap}' đã tồn tại. Không ghi đè.");
            return 1;
        }

        var adminRole = await context.VaiTros.FirstOrDefaultAsync(v => v.MaVaiTroHienThi == "ADMIN");
        if (adminRole == null)
        {
            Console.WriteLine("Chưa có vai trò ADMIN trong DB. Hãy chạy app 1 lần để seed vai trò trước.");
            return 1;
        }

        var branch = await context.ChiNhanhs.OrderBy(c => c.MaChiNhanh).FirstOrDefaultAsync();
        if (branch == null)
        {
            Console.WriteLine("Chưa có chi nhánh trong DB. Hãy chạy app 1 lần để seed chi nhánh trước.");
            return 1;
        }

        context.NguoiDungs.Add(new NguoiDung
        {
            TenDangNhap = tenDangNhap,
            MatKhauBam = BCrypt.Net.BCrypt.HashPassword(matKhau),
            HoTen = hoTen,
            MaVaiTro = adminRole.MaVaiTro,
            MaChiNhanh = branch.MaChiNhanh,
            Email = $"{tenDangNhap}@qltdbank.com",
            TrangThai = "HOAT_DONG",
            NgayTao = DateTime.Now,
            NgayCapNhat = DateTime.Now,
        });

        await context.SaveChangesAsync();

        Console.WriteLine($"Đã tạo tài khoản ADMIN: '{tenDangNhap}' (chi nhánh: {branch.TenChiNhanh}).");
        Console.WriteLine("Mật khẩu KHÔNG được hiển thị ở đây — đây là giá trị bạn vừa nhập.");
        return 0;
    }

    private static async Task<int> ResetPasswordAsync(string tenDangNhap, string matKhau, AppDbContext context)
    {
        if (string.IsNullOrWhiteSpace(matKhau) || matKhau.Length < 8)
        {
            Console.WriteLine("Mật khẩu phải có ít nhất 8 ký tự.");
            return 1;
        }

        var user = await context.NguoiDungs.FirstOrDefaultAsync(u => u.TenDangNhap == tenDangNhap);
        if (user == null)
        {
            Console.WriteLine($"Không tìm thấy tài khoản '{tenDangNhap}'.");
            return 1;
        }

        user.MatKhauBam = BCrypt.Net.BCrypt.HashPassword(matKhau);
        user.TrangThai = "HOAT_DONG";
        user.NgayCapNhat = DateTime.Now;
        await context.SaveChangesAsync();

        Console.WriteLine($"Đã đặt lại mật khẩu cho tài khoản '{tenDangNhap}'.");
        return 0;
    }

    private static string? GetArg(string[] args, string name)
    {
        var idx = Array.IndexOf(args, name);
        if (idx >= 0 && idx + 1 < args.Length)
            return args[idx + 1];
        return null;
    }

    /// <summary>
    /// Đọc mật khẩu không echo (ẩn ký tự gõ). Nếu console không hỗ trợ thì
    /// fallback sang đọc dòng thường — vẫn chạy được trong môi trường CI.
    /// </summary>
    private static string ReadPasswordInteractive(string prompt)
    {
        Console.Write(prompt);
        try
        {
            var buffer = new StringBuilder();
            while (true)
            {
                var key = Console.ReadKey(intercept: true);
                if (key.Key == ConsoleKey.Enter) break;
                if (key.Key == ConsoleKey.Backspace)
                {
                    if (buffer.Length > 0) buffer.Length--;
                    continue;
                }
                if (!char.IsControl(key.KeyChar)) buffer.Append(key.KeyChar);
            }
            Console.WriteLine();
            return buffer.ToString();
        }
        catch (InvalidOperationException)
        {
            // Console không hỗ trợ ReadKey (redirect) → đọc dòng
            return Console.ReadLine() ?? string.Empty;
        }
    }
}
