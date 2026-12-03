using QuanLyTinDung.Application.Constants;

namespace QuanLyTinDung.Tests;

/// <summary>
/// Test state machine hồ sơ vay — đặt nền cho guard trong
/// HoSoVayController.UpdateTrangThai (chặn chuyển trạng thái nhảy cóc).
/// </summary>
public class HoSoVayStateMachineTests
{
    [Fact]
    public void MoicHuyen_StepHopLe_CanTransition()
    {
        Assert.True(HoSoVayStateMachine.CanTransition("MOI", "DA_NOP"));
        Assert.True(HoSoVayStateMachine.CanTransition("MOI", "DANG_XEM_XET"));
        Assert.True(HoSoVayStateMachine.CanTransition("MOI", "TU_CHOI"));
    }

    [Fact]
    public void NhayCoc_StepMua_CanTransition()
    {
        // MOI không được nhảy thẳng sang DA_GIAI_NGAN / DA_PHE_DUYET
        Assert.False(HoSoVayStateMachine.CanTransition("MOI", "DA_GIAI_NGAN"));
        Assert.False(HoSoVayStateMachine.CanTransition("MOI", "DA_PHE_DUYET"));
        Assert.False(HoSoVayStateMachine.CanTransition("DANG_THAM_DINH", "DA_GIAI_NGAN"));
    }

    [Fact]
    public void Terminal_States_KhongChuyenDuoc()
    {
        Assert.False(HoSoVayStateMachine.CanTransition("TU_CHOI", "MOI"));
        Assert.False(HoSoVayStateMachine.CanTransition("DA_DONG", "MOI"));
        Assert.Empty(HoSoVayStateMachine.AllowedNext("TU_CHOI"));
        Assert.Empty(HoSoVayStateMachine.AllowedNext("DA_DONG"));
    }

    [Fact]
    public void TruongThaiKhongBiet_KhongCanTransition()
    {
        Assert.False(HoSoVayStateMachine.IsKnown("CHUA_BIT"));
        Assert.False(HoSoVayStateMachine.CanTransition("CHUA_BIT", "DA_NOP"));
        Assert.False(HoSoVayStateMachine.CanTransition("MOI", "CHUA_BIT"));
    }

    [Fact]
    public void NotCaseSensitive()
    {
        Assert.True(HoSoVayStateMachine.CanTransition("moi", "DA_NOP"));
        Assert.True(HoSoVayStateMachine.IsKnown("moi"));
    }

    [Theory]
    [InlineData("MOI", new[] { "DA_NOP", "DANG_XEM_XET", "TU_CHOI" })]
    [InlineData("CHO_PHE_DUYET", new[] { "DA_PHE_DUYET", "TU_CHOI" })]
    [InlineData("DA_PHE_DUYET", new[] { "DA_LAP_HOP_DONG" })]
    [InlineData("DA_GIAI_NGAN", new[] { "DA_DONG" })]
    public void AllowedNext_GiayUngMaPhieu(string current, string[] expected)
    {
        var result = HoSoVayStateMachine.AllowedNext(current);
        Assert.Equal(expected, result);
    }
}
