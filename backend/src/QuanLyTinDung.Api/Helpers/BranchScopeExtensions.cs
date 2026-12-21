using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Domain.Entities;

namespace QuanLyTinDung.Api.Helpers;

/// <summary>
/// Centralized branch scoping for records that belong to a loan application.
/// Central/administrative roles remain cross-branch; CREDIT_OFFICER is limited
/// to applications created by users in their own branch.
/// </summary>
public static class BranchScopeExtensions
{
    public static IQueryable<HoSoVay> ScopeToBranch(
        this IQueryable<HoSoVay> query,
        ClaimsPrincipal user)
    {
        if (!user.ShouldScopeByBranch())
            return query;

        var branchId = user.CurrentBranchId()!.Value;
        // Include the owner navigation here because every branch-scoped detail
        // query must apply the same ownership predicate before materialization.
        // It also keeps the behavior consistent for relational and test providers.
        return query
            .Include(h => h.CanBo)
            .Where(h => h.CanBo != null && h.CanBo.MaChiNhanh == branchId);
    }

    public static IQueryable<long> ScopedLoanIds(
        this IQueryable<HoSoVay> loans,
        ClaimsPrincipal user)
    {
        return loans.ScopeToBranch(user).Select(h => h.MaHoSo);
    }

    public static IQueryable<KhachHang> ScopeCustomersToBranch(
        this IQueryable<KhachHang> query,
        ClaimsPrincipal user)
    {
        if (!user.ShouldScopeByBranch())
            return query;

        var branchId = user.CurrentBranchId()!.Value;
        return query.Where(k => k.HoSoVays.Any(h => h.CanBo != null && h.CanBo.MaChiNhanh == branchId));
    }

    public static IQueryable<HopDongVay> ScopeContractsToBranch(
        this IQueryable<HopDongVay> query,
        ClaimsPrincipal user)
    {
        if (!user.ShouldScopeByBranch())
            return query;

        var branchId = user.CurrentBranchId()!.Value;
        return query.Where(c => c.HoSoVay != null && c.HoSoVay.CanBo != null && c.HoSoVay.CanBo.MaChiNhanh == branchId);
    }

    public static async Task<bool> CanAccessLoanAsync(
        this IQueryable<HoSoVay> query,
        ClaimsPrincipal user,
        long hoSoId,
        CancellationToken cancellationToken = default)
        => await query.ScopeToBranch(user).AnyAsync(h => h.MaHoSo == hoSoId, cancellationToken);
}
