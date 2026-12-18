# Plan: Sửa 5 bug nghiệp vụ (backend + frontend + tests)

Context: audit phát hiện 5 lỗ hổng logic mà bộ 18 test hiện có không che phủ. UI/brand không đụng. Mọi thay đổi giữ API shape, chỉ thêm validation (trả 400 có thông tin) và chặn transition hợp lệ.

## 1. State machine hồ sơ vay (P1)

**File mới:** `backend/src/QuanLyTinDung.Application/Constants/HoSoVayStateMachine.cs`
- static class, map `current → allowed next[]`:
  - `MOI` → DA_NOP, DANG_XEM_XET, TU_CHOI
  - `DA_NOP` → DANG_XEM_XET, DANG_THAM_DINH, TU_CHOI
  - `DANG_XEM_XET` → DU_TAI_LIEU, DANG_THAM_DINH, TU_CHOI
  - `DU_TAI_LIEU` → DANG_THAM_DINH, TU_CHOI
  - `DANG_THAM_DINH` → CHO_PHE_DUYET, TU_CHOI
  - `CHO_PHE_DUYET` → DA_PHE_DUYET, TU_CHOI
  - `DA_PHE_DUYET` → DA_LAP_HOP_DONG
  - `DA_LAP_HOP_DONG` → DA_GIAI_NGAN
  - `DA_GIAI_NGAN` → DA_DONG
  - `TU_CHOI`, `DA_DONG` → [] (terminal)
- Method: `bool CanTransition(string from, string to)`, `string[] AllowedNext(string current)`.

**Sửa:** `HoSoVayController.UpdateTrangThai` (line ~273)
- Validate `dto.TrangThai` nằm trong tập 11 trạng thái hợp lệ (không thì 400).
- Validate transition current → target bằng state machine; không hợp lệ → `BadRequest` kèm message "Không thể chuyển từ X sang Y. Cho phép: …".
- Các caller khác (PheDuyet, HopDong) đã tự guard đúng map — không đổi.

**Sửa frontend:** `src/utils/constants.ts` — thêm `LUC_TRANG_THAI_CHO_PHEP` (mirror map trên). `LoanList.tsx` (status modal, ~line 356-362): dropdown chỉ hiện các trạng thái được phép từ trạng thái hiện tại (hiện để user chọn BẤT KỶ trạng thái). Giữ nguyên filter dropdown (filter không cần giới hạn).

**Test mới:** `backend/tests/.../HoSoVayStateMachineTests.cs` — ~6 cases (allowed, skipped-forward rejected, terminal states, unknown status).

## 2. Overpayment (P2)

**Sửa:** `ThanhToanController.Create` (line ~187-196)
- Tính `remaining = max(tongPhaiTraKy - tongDaTraTruoc, 0)` trước khi insert.
- `if (dto.SoTienDaTra > remaining)` → 400 "Số tiền vượt quá số chưa trả của kỳ N: remaining đ". Chặn hoàn toàn (không tự cap, vì cap âm nghĩa là hệ thống tự ghi nhận tiền sai).

## 3. Phân bổ âm / vượt (P2)

**Sửa:** `ThanhToanController.Create`
- Guard rõ trong controller (không chỉ dựa DataAnnotations): `SoTienApGoc/Lai/Phi < 0` → 400.
- `SoTienApGoc + SoTienApLai + SoTienApPhi > SoTienDaTra` → 400 "Tổng phân bổ vượt số tiền đã trả".
- `SoTienApGoc > GocPhaiTra kỳ - gốc đã phân bổ trước đó` → 400 (tránh ghi sổ gốc vượt nợ gốc kỳ; tính bằng SUM SoTienApGoc của các thanh toán cũ cùng kỳ).

## 4. Job quá hạn dùng Max thay Min (P2)

**Sửa:** `OverdueContractJob.RunAsync` line 88: `g.Max(r => r.NgayDenHan)` → `g.Min(...)` + sửa comment. Lý do: kỳ DÀI NGAY NHẤT (trễ nhiều nhất) phải quyết định mức quá hạn; Max làm hợp đồng có kỳ cũ trễ 90 ngày nhưng kỳ mới chưa tới hạn bị đánh dấu QUA_HAN thường.

## 5. LoanScheduleService tự sửa input sai (P2)

**Sửa:** `LoanScheduleService.BuildSchedule`
- Bỏ `if (tienGoc < 0) tienGoc = 0;` và `if (months <= 0) months = 1;`.
- Thay bằng `throw new ArgumentOutOfRangeException` với 3 trường hợp: `tienGoc < 0`, `laiSuatNam < 0`, `ngayDaoHan <= ngayBatDau`. (Caller `HopDongController.Create` đã validate dates + soTienVay > 0 trước khi gọi → path này là defensive double-check; giữ principal = 0 được phép vì test `TienGocBangKhongSinhLai` và caller tự chặn <0.)

**Sửa test:** `LoanScheduleServiceTests.BuildSchedule_KyHanKhongHopLe_PhaiCoItNhatMotKy` — test này đang ghi nhận behavior sai (dates trùng → 1 kỳ). Đổi thành `Assert.Throws<ArgumentOutOfRangeException>`. Thêm 1 test: principal âm / lãi âm → throw.

## Current implementation state

Implemented: state-machine class + controller validation, payment allocation/overpayment guards, overdue job `Min` correction, schedule input exceptions + updated tests, frontend transition map, and LoanList status modal limited to allowed transitions. Remaining: add the state-machine unit tests (`HoSoVayStateMachineTests`) and run `dotnet test` + `npm run build` to verify everything green.

## Verification

```powershell
dotnet test .\backend\tests\QuanLyTinDung.Tests\QuanLyTinDung.Tests.csproj
dotnet build .\backend\src\QuanLyTinDung.Api\QuanLyTinDung.Api.csproj
npm run build
```
Mục tiêu: test xanh (18 cũ + ~8 mới), build 2 phía sạch. Smoke thủ công (nếu cần): tạo thanh toán vượt số còn lại → 400; đổi trạng thái nhảy cóc MOI→DA_GIAI_NGAN → 400 có thông tin.

Lưu ý scope: KHÔNG thêm auto-close hợp đồng (khi đủ kỳ trả hết → DA_DONG) trong plan này — DA_DONG vẫn đặt tay được từ DA_GIAI_NGAN qua modal trạng thái; có thể làm sau nếu cần.
