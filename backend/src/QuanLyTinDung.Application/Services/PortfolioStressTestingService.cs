using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Application.Services;

public interface IPortfolioStressTestingService
{
    PortfolioStressResult Analyze(PortfolioStressRequest request, IReadOnlyList<PortfolioStressInput> inputs);
}

/// <summary>
/// Pure portfolio sensitivity analysis. It never writes to the database and
/// skips loans that do not have the metric required by the selected scenario.
/// </summary>
public sealed class PortfolioStressTestingService : IPortfolioStressTestingService
{
    public PortfolioStressResult Analyze(PortfolioStressRequest request, IReadOnlyList<PortfolioStressInput> inputs)
    {
        var scenario = Normalize(request);
        var candidates = inputs.Select(input => Evaluate(input, scenario)).Where(x => x != null).Select(x => x!).ToList();
        var affected = candidates.Where(x => x.Affected).OrderByDescending(x => x.Input.SoTien).ThenBy(x => x.Input.MaHoSo).ToList();

        var dtiPairs = candidates.Where(x => x.DtiBefore.HasValue && x.DtiAfter.HasValue).ToList();
        var ltvPairs = candidates.Where(x => x.LtvBefore.HasValue && x.LtvAfter.HasValue).ToList();
        var result = new PortfolioStressResult
        {
            KichBan = scenario.Type,
            TenKichBan = scenario.Name,
            MucDoPhanTram = scenario.Percent,
            TongHoSoPhanTich = inputs.Count,
            SoHoSoDuDuLieu = candidates.Count,
            SoHoSoBiAnhHuong = affected.Count,
            TongDuNoPhanTich = candidates.Sum(x => x.Input.SoTien),
            TongDuNoBiAnhHuong = affected.Sum(x => x.Input.SoTien),
            DtiTrungBinhTruoc = Average(dtiPairs.Select(x => x.DtiBefore!.Value)),
            DtiTrungBinhSau = Average(dtiPairs.Select(x => x.DtiAfter!.Value)),
            LtvTrungBinhTruoc = Average(ltvPairs.Select(x => x.LtvBefore!.Value)),
            LtvTrungBinhSau = Average(ltvPairs.Select(x => x.LtvAfter!.Value)),
            HoSoBiAnhHuong = affected.Take(50).Select(x => new PortfolioStressLoan
            {
                MaHoSo = x.Input.MaHoSo,
                MaHoSoHienThi = x.Input.MaHoSoHienThi,
                TenKhachHang = x.Input.TenKhachHang,
                ChiNhanh = x.Input.ChiNhanh,
                SoTien = x.Input.SoTien,
                ChiSo = x.Metric,
                GiaTriTruoc = x.Before,
                GiaTriSau = x.After,
                MucDo = x.Severity,
                LyDo = x.Reason
            }).ToList()
        };

        result.TheoChiNhanh = affected
            .GroupBy(x => x.Input.ChiNhanh)
            .Select(g => new PortfolioStressBranch
            {
                ChiNhanh = g.Key,
                SoHoSoBiAnhHuong = g.Count(),
                DuNoBiAnhHuong = g.Sum(x => x.Input.SoTien)
            })
            .OrderByDescending(x => x.DuNoBiAnhHuong)
            .ThenBy(x => x.ChiNhanh)
            .ToList();
        return result;
    }

    private static Scenario Normalize(PortfolioStressRequest request)
    {
        var type = request.KichBan?.Trim().ToUpperInvariant() ?? string.Empty;
        if (type is not (PortfolioStressScenarioTypes.IncomeDrop or PortfolioStressScenarioTypes.CollateralDrop or PortfolioStressScenarioTypes.RateIncrease))
            throw new ArgumentException("Kịch bản không được hỗ trợ.", nameof(request));
        var percent = Math.Clamp(request.MucDoPhanTram, 0m, 80m);
        var name = type switch
        {
            PortfolioStressScenarioTypes.IncomeDrop => "Thu nhập giảm",
            PortfolioStressScenarioTypes.CollateralDrop => "Giá trị tài sản bảo đảm giảm",
            _ => "Lãi suất tăng"
        };
        return new Scenario(type, name, percent);
    }

    private static Evaluation? Evaluate(PortfolioStressInput input, Scenario scenario)
    {
        if (input.SoTien <= 0 || input.KyHanThang <= 0)
            return null;

        var paymentBefore = MonthlyPayment(input.SoTien, input.LaiSuatNam, input.KyHanThang);
        if (paymentBefore <= 0)
            return null;
        decimal? dtiBefore = input.ThuNhapThang is > 0 && input.ChiPhiThang.HasValue
            ? (paymentBefore + Math.Max(0m, input.ChiPhiThang.Value)) / input.ThuNhapThang.Value
            : null;
        decimal? ltvBefore = input.GiaTriTaiSan is > 0 ? input.SoTien / input.GiaTriTaiSan.Value : null;

        decimal? dtiAfter = dtiBefore;
        decimal? ltvAfter = ltvBefore;
        decimal before;
        decimal after;
        string metric;
        string reason;

        switch (scenario.Type)
        {
            case PortfolioStressScenarioTypes.IncomeDrop:
                if (input.ThuNhapThang is not > 0 || !input.ChiPhiThang.HasValue || !input.LaiSuatNam.HasValue) return null;
                var incomeAfter = input.ThuNhapThang.Value * (1m - scenario.Percent / 100m);
                if (incomeAfter <= 0) return null;
                dtiAfter = (paymentBefore + Math.Max(0m, input.ChiPhiThang.Value)) / incomeAfter;
                before = dtiBefore!.Value;
                after = dtiAfter.Value;
                metric = "DTI";
                reason = after >= 0.60m ? "DTI sau mô phỏng vượt ngưỡng 60%." : after >= 0.40m ? "DTI sau mô phỏng vào vùng cần xem xét." : "DTI tăng nhưng vẫn trong ngưỡng.";
                break;
            case PortfolioStressScenarioTypes.CollateralDrop:
                if (input.GiaTriTaiSan is not > 0) return null;
                var collateralAfter = input.GiaTriTaiSan.Value * (1m - scenario.Percent / 100m);
                if (collateralAfter <= 0) return null;
                ltvAfter = input.SoTien / collateralAfter;
                before = ltvBefore!.Value;
                after = ltvAfter.Value;
                metric = "LTV";
                reason = after > 0.85m ? "LTV sau mô phỏng vượt ngưỡng 85%." : after > 0.75m ? "LTV sau mô phỏng vào vùng cần xem xét." : "LTV tăng nhưng vẫn trong ngưỡng.";
                break;
            default:
                if (!input.LaiSuatNam.HasValue || input.ThuNhapThang is not > 0 || !input.ChiPhiThang.HasValue) return null;
                // Mức độ mô phỏng là phần trăm tương đối (ví dụ 20 = tăng 20%),
                // không phải cộng thẳng 20 điểm vào lãi suất năm.
                var rateAfter = NormalizeAnnualRate(input.LaiSuatNam.Value) * (1m + scenario.Percent / 100m);
                var paymentAfter = MonthlyPayment(input.SoTien, rateAfter, input.KyHanThang);
                if (paymentAfter <= 0) return null;
                dtiAfter = (paymentAfter + Math.Max(0m, input.ChiPhiThang.Value)) / input.ThuNhapThang.Value;
                before = dtiBefore!.Value;
                after = dtiAfter.Value;
                metric = "DTI";
                reason = after >= 0.60m ? "Lãi suất tăng làm DTI vượt ngưỡng 60%." : after >= 0.40m ? "Lãi suất tăng làm DTI vào vùng cần xem xét." : "DTI tăng nhưng vẫn trong ngưỡng.";
                break;
        }

        var affected = scenario.Type == PortfolioStressScenarioTypes.IncomeDrop || scenario.Type == PortfolioStressScenarioTypes.RateIncrease
            ? after >= 0.40m && after > before
            : after > 0.75m && after > before;
        return new Evaluation(input, affected, metric, before, after, Severity(after, scenario.Type), reason, dtiBefore, dtiAfter, ltvBefore, ltvAfter);
    }

    private static decimal MonthlyPayment(decimal principal, decimal? annualRate, int term)
    {
        if (principal <= 0 || term <= 0) return 0m;
        var monthlyRate = NormalizeAnnualRate(annualRate) / 12m;
        if (monthlyRate == 0) return Math.Round(principal / term, 2);
        var powerDouble = Math.Pow(1d + (double)monthlyRate, term);
        if (!double.IsFinite(powerDouble)
            || powerDouble <= 1d
            || powerDouble > (double)decimal.MaxValue)
            return 0m;

        var power = (decimal)powerDouble;
        return Math.Round(principal * monthlyRate * power / (power - 1m), 2);
    }

    private static decimal NormalizeAnnualRate(decimal? annualRate)
    {
        var rate = annualRate.GetValueOrDefault();
        if (rate <= 0) return 0m;
        // Database stores rates as decimals (0.12 = 12%). Accept percentage
        // values from manually entered demo data as well (12 = 12%).
        return rate > 1m ? rate / 100m : rate;
    }

    private static string Severity(decimal value, string type) => type == PortfolioStressScenarioTypes.CollateralDrop
        ? value > 0.85m ? "CAO" : value > 0.75m ? "TRUNG_BINH" : "THAP"
        : value >= 0.60m ? "CAO" : value >= 0.40m ? "TRUNG_BINH" : "THAP";

    private static decimal? Average(IEnumerable<decimal> values)
    {
        var array = values.ToArray();
        return array.Length == 0 ? null : Math.Round(array.Average(), 4);
    }

    private sealed record Scenario(string Type, string Name, decimal Percent);
    private sealed record Evaluation(PortfolioStressInput Input, bool Affected, string Metric, decimal Before, decimal After, string Severity, string Reason, decimal? DtiBefore, decimal? DtiAfter, decimal? LtvBefore, decimal? LtvAfter);
}
