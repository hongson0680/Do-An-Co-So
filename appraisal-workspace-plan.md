# Nâng cấp trang Thẩm định thành appraisal workspace

## Context

Trang Thẩm định hiện đã có hàng chờ và form tạo kết quả, nhưng còn thiên về table CRUD: chưa có snapshot rủi ro rõ ràng, detail context của hồ sơ, validation theo điểm tín dụng và trạng thái lỗi tải chưa đủ rõ. Bước này sẽ làm trang phù hợp với design system Ledger / Institutional Banking trong `DESIGN.md`: nhanh quét, có cơ sở quyết định, không giả dữ liệu và giữ nguyên API/permission/backend.

## Recommended approach

- Chỉ thay đổi `src/features/appraisal/pages/AppraisalList.tsx`; giữ `thamDinhApi`, `hoSoVayApi`, route, permission backend và logic chuyển hồ sơ sang `CHO_PHE_DUYET`.
- Tổ chức trang thành ba vùng:
  1. Header + KPI snapshot: hồ sơ chờ, đã thẩm định, rủi ro cao/khuyến nghị cần xem xét.
  2. Hàng chờ thẩm định dạng card/list có mã hồ sơ, khách hàng, số tiền, kỳ hạn, trạng thái và CTA rõ.
  3. Lịch sử kết quả thẩm định dạng bảng có risk score, DTI, recommendation và ngày đánh giá.
- Từ hàng chờ mở appraisal modal/drawer với context card:
  - Mã hồ sơ, khách hàng, sản phẩm, số tiền, kỳ hạn, mục đích.
  - Công thức DTI realtime dùng đúng logic backend: số tiền đề nghị / (thu nhập tháng × 12).
  - Indicator/rating DTI dùng class Tailwind tĩnh, không dựng class động.
- Form thẩm định chia nhóm:
  - Khả năng tài chính: thu nhập, chi phí.
  - Điểm thành phần: thu nhập, tài sản bảo đảm, CIC, điểm rủi ro.
  - Kết luận: khuyến nghị, ghi chú.
- Validation frontend:
  - Hồ sơ bắt buộc.
  - Thu nhập/chi phí không âm.
  - Các điểm phải trong 0–100.
  - Điểm rủi ro phải trong 0–100.
  - Ghi chú bắt buộc khi chọn `CAN_BO_SUNG`, `DE_NGHI_TU_CHOI` hoặc `CHUYEN_HOI_DONG_RUI_RO`.
  - Hiển thị lỗi thân thiện, reset khi nhập lại; không lộ lỗi SQL.
- Sửa các vấn đề nghiệp vụ/UI hiện tại:
  - `loadPendingLoans` chỉ lấy `DANG_THAM_DINH`; hồ sơ `CHO_PHE_DUYET` đã có kết quả thì không nên xuất hiện như chưa thẩm định.
  - Có list error + nút thử lại cho hai nguồn dữ liệu.
  - Không dùng KPI giả như “3 yếu tố” làm số liệu; đổi thành chỉ số có thể tính từ dữ liệu hiện tại và ghi rõ phạm vi.
  - Giữ loading skeleton/empty state, focus/keyboard và `motion-safe`.
- Bám design system:
  - Paper canvas, white work surfaces, ink header, semantic jade/amber/red.
  - Tabular numerals cho tiền, điểm, tỷ lệ.
  - Không gradient, glassmorphism, animation liên tục hoặc card mosaic đồng cấp.

## Critical files

- `src/features/appraisal/pages/AppraisalList.tsx` — thay đổi chính.
- `src/api/thamdinh.api.ts` — giữ DTO/API contract.
- `src/api/hosovay.api.ts` — dùng dữ liệu hồ sơ và update status.
- `src/components/common/{Table,Modal,Button,Input,Select,StatusBadge,PageHeader,SectionCard,StatTile,Loading}.tsx` — tái sử dụng.
- `backend/src/QuanLyTinDung.Api/Controllers/ThamDinhController.cs` — đối chiếu công thức/validation, không sửa trong scope.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj`.
- Kiểm tra hàng chờ có/empty/loading/error, tạo thẩm định thành công, chuyển trạng thái, reload history.
- Kiểm tra DTI realtime khớp backend, các giới hạn điểm và ghi chú bắt buộc.
- Kiểm tra responsive, keyboard focus, Escape, aria labels, reduced motion và không page-level horizontal scroll.
