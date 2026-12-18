using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Application.Services;

public interface ICreditPolicyLabService
{
    CreditPolicyLabResult Analyze(CreditPolicyLabRequest request, IReadOnlyList<CreditPolicyLabInput> inputs);
}

public sealed class CreditPolicyLabService : ICreditPolicyLabService
{
    public CreditPolicyLabResult Analyze(CreditPolicyLabRequest request, IReadOnlyList<CreditPolicyLabInput> inputs)
    {
        Validate(request);
        var current = new CreditPolicyLabRequest();
        var changed = inputs
            .Select(input => Compare(input, current, request))
            .Where(item => item != null)
            .Select(item => item!)
            .Where(item => item.KetQuaHienTai != item.KetQuaMoPhong)
            .OrderByDescending(item => item.SoTienDeNghi)
            .ThenBy(item => item.MaHoSo)
            .ToList();

        return new CreditPolicyLabResult
        {
            ChinhSachHienTai = current,
            ChinhSachMoPhong = request,
            TongHoSoPhanTich = inputs.Count,
            SoHoSoDuDuLieu = inputs.Count(i => i.Dti.HasValue || i.Ltv.HasValue || i.DiemRuiRo.HasValue),
            SoHoSoThayDoi = changed.Count,
            SoHoSoCaiThien = changed.Count(i => IsBetter(i.KetQuaMoPhong, i.KetQuaHienTai)),
            SoHoSoXauDi = changed.Count(i => IsBetter(i.KetQuaHienTai, i.KetQuaMoPhong)),
            TongDuNoThayDoi = changed.Sum(i => i.SoTienDeNghi),
            HoSoThayDoi = changed.Take(100).ToList()
        };
    }

    private static CreditPolicyLabLoan? Compare(CreditPolicyLabInput input, CreditPolicyLabRequest current, CreditPolicyLabRequest simulated)
    {
        var currentResult = Evaluate(input, current);
        var simulatedResult = Evaluate(input, simulated);
        if (currentResult == null || simulatedResult == null) return null;
        if (currentResult == simulatedResult) return null;

        var reason = currentResult == "TU_CHOI" && simulatedResult != "TU_CHOI"
            ? "Chính sách mô phỏng nới ngưỡng kiểm soát cho hồ sơ này."
            : "Chính sách mô phỏng siết ngưỡng kiểm soát cho hồ sơ này.";
        var detail = BuildDetail(input, current, simulated);
        return new CreditPolicyLabLoan
        {
            MaHoSo = input.MaHoSo,
            MaHoSoHienThi = input.MaHoSoHienThi,
            TenKhachHang = input.TenKhachHang,
            ChiNhanh = input.ChiNhanh,
            SoTienDeNghi = input.SoTienDeNghi,
            KetQuaHienTai = currentResult,
            KetQuaMoPhong = simulatedResult,
            LyDoThayDoi = reason,
            ChiTiet = detail
        };
    }

    private static string? Evaluate(CreditPolicyLabInput input, CreditPolicyLabRequest policy)
    {
        var hasMetric = false;
        if (input.Dti.HasValue)
        {
            hasMetric = true;
            if (input.Dti.Value >= policy.DtiTuChoi) return "TU_CHOI";
        }
        if (input.Ltv.HasValue)
        {
            hasMetric = true;
            if (input.Ltv.Value > policy.LtvToiDa) return "TU_CHOI";
        }
        if (input.SoTienDeNghi > policy.HanMucL1) return "TU_CHOI";
        if (input.Dti.HasValue && input.Dti.Value >= policy.DtiCanhBao) return "XEM_XET";
        if (input.Ltv.HasValue && input.Ltv.Value > policy.LtvCanhBao) return "XEM_XET";
        if (input.DiemRuiRo.HasValue)
        {
            hasMetric = true;
            if (input.DiemRuiRo.Value >= 70m) return "TU_CHOI";
            if (input.DiemRuiRo.Value >= 40m) return "XEM_XET";
        }
        return hasMetric ? "DUYET" : null;
    }

    private static string BuildDetail(CreditPolicyLabInput input, CreditPolicyLabRequest current, CreditPolicyLabRequest simulated)
    {
        var changes = new List<string>();
        if (current.DtiCanhBao != simulated.DtiCanhBao) changes.Add($"DTI cảnh báo {current.DtiCanhBao:P0} → {simulated.DtiCanhBao:P0}");
        if (current.DtiTuChoi != simulated.DtiTuChoi) changes.Add($"DTI từ chối {current.DtiTuChoi:P0} → {simulated.DtiTuChoi:P0}");
        if (current.LtvCanhBao != simulated.LtvCanhBao) changes.Add($"LTV cảnh báo {current.LtvCanhBao:P0} → {simulated.LtvCanhBao:P0}");
        if (current.LtvToiDa != simulated.LtvToiDa) changes.Add($"LTV tối đa {current.LtvToiDa:P0} → {simulated.LtvToiDa:P0}");
        if (current.HanMucL1 != simulated.HanMucL1) changes.Add($"Hạn mức L1 {current.HanMucL1:N0}đ → {simulated.HanMucL1:N0}đ");
        return string.Join("; ", changes);
    }

    private static bool IsBetter(string candidate, string baseline) => Rank(candidate) < Rank(baseline);
    private static int Rank(string value) => value switch { "DUYET" => 0, "XEM_XET" => 1, "TU_CHOI" => 2, _ => 3 };

    private static void Validate(CreditPolicyLabRequest request)
    {
        if (request.DtiCanhBao <= 0 || request.DtiTuChoi <= request.DtiCanhBao || request.DtiTuChoi > 1)
            throw new ArgumentException("Ngưỡng DTI không hợp lệ: DTI cảnh báo phải nhỏ hơn DTI từ chối và DTI từ chối không vượt 100%.");
        if (request.LtvCanhBao <= 0 || request.LtvToiDa <= request.LtvCanhBao || request.LtvToiDa > 1)
            throw new ArgumentException("Ngưỡng LTV không hợp lệ: LTV cảnh báo phải nhỏ hơn LTV tối đa và LTV tối đa không vượt 100%.");
        if (request.HanMucL1 <= 0) throw new ArgumentException("Hạn mức phê duyệt L1 phải lớn hơn 0.");
    }
}
