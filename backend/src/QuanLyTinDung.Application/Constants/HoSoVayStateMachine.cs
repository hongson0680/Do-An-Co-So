namespace QuanLyTinDung.Application.Constants;

public static class HoSoVayStateMachine
{
    private static readonly IReadOnlyDictionary<string, string[]> Transitions =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["MOI"] = ["DA_NOP", "DANG_XEM_XET", "TU_CHOI"],
            ["DA_NOP"] = ["DANG_XEM_XET", "DANG_THAM_DINH", "TU_CHOI"],
            ["DANG_XEM_XET"] = ["DU_TAI_LIEU", "DANG_THAM_DINH", "TU_CHOI"],
            ["DU_TAI_LIEU"] = ["DANG_THAM_DINH", "TU_CHOI"],
            ["DANG_THAM_DINH"] = ["CHO_PHE_DUYET", "TU_CHOI"],
            ["CHO_PHE_DUYET"] = ["DA_PHE_DUYET", "TU_CHOI"],
            ["DA_PHE_DUYET"] = ["DA_LAP_HOP_DONG"],
            ["DA_LAP_HOP_DONG"] = ["DA_GIAI_NGAN"],
            ["DA_GIAI_NGAN"] = ["DA_DONG"],
            ["TU_CHOI"] = [],
            ["DA_DONG"] = []
        };

    public static bool IsKnown(string status) => !string.IsNullOrWhiteSpace(status) && Transitions.ContainsKey(status);

    public static bool CanTransition(string current, string target) =>
        IsKnown(current) && IsKnown(target) &&
        Transitions[current].Contains(target, StringComparer.OrdinalIgnoreCase);

    public static IReadOnlyList<string> AllowedNext(string current) =>
        Transitions.TryGetValue(current, out var next) ? next : Array.Empty<string>();
}
