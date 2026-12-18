# Nâng cấp trang Thanh toán thành payment operations workspace

## Context

Trang Thanh toán hiện đã có ledger giao dịch, lọc ngày/kênh/tìm kiếm và form chọn hợp đồng → kỳ trả nợ → ghi nhận thanh toán. Tuy nhiên trạng thái lỗi tải chưa rõ, KPI chỉ nhìn vào số tiền theo kênh, bảng thiếu ngữ cảnh kỳ trả nợ và giao dịch, form chưa validate chi tiết trước khi gửi, chưa có pagination/empty distinction và thao tác đang dồn vào một modal dài. Mục tiêu là tạo workspace vận hành thu nợ theo Ledger / Institutional Banking trong `DESIGN.md`, giữ nguyên route, API, permission và business rules backend.

## Recommended approach

- Tập trung thay đổi trong `src/features/payments/pages/PaymentList.tsx`; giữ `thanhToanApi`, `hopDongApi`, `exportApi`, deep-link navigation tới `/contracts?maHopDong=...` và permission `PERM.CREATE_PAYMENT`.
- Giữ đúng business rules backend:
  - Chỉ Finance được POST thanh toán.
  - Hợp đồng, hồ sơ và kỳ trả nợ phải liên kết đúng.
  - Phân bổ gốc/lãi/phí không âm và không vượt số tiền đã trả.
  - Tổng thanh toán không vượt số còn nợ của kỳ; backend vẫn là nguồn kiểm tra cuối cùng.
- Nâng portfolio snapshot theo dữ liệu đã tải/lọc:
  - Số giao dịch.
  - Tổng tiền đã thu.
  - Tổng áp gốc và áp lãi.
  - Số giao dịch/khoản thu tiền mặt, chuyển khoản và thẻ hoặc tỷ trọng kênh.
  - Hiển thị rõ “theo điều kiện lọc”, không tạo số liệu kỳ vọng giả.
- Nâng filter bar:
  - Từ ngày/đến ngày với validation ngày bắt đầu không sau ngày kết thúc.
  - Kênh thanh toán.
  - Tìm theo mã thanh toán, số giao dịch, số hợp đồng, mã hồ sơ.
  - Nút reset filter và trạng thái kết quả.
- Nâng ledger:
  - Identity block cho mã thanh toán, mã giao dịch và hợp đồng liên kết.
  - Kỳ trả nợ, tổng tiền, phân bổ gốc/lãi/phí, kênh và ngày ghi nhận.
  - Status/semantic badges cho kênh, không dùng màu đơn thuần.
  - Click hợp đồng điều hướng về contract detail drawer; action/button phải stop propagation nếu dùng row click.
  - Error state + retry, loading state, empty state phân biệt chưa có dữ liệu và không khớp filter.
  - Pagination client-side rõ ràng nếu dữ liệu 500 bản ghi; không hiển thị tất cả trong một bảng dài.
- Nâng form ghi nhận thanh toán thành workflow hai bước:
  - Bước 1 chọn hợp đồng và kỳ chưa thanh toán; hiển thị lỗi tải hợp đồng/lịch trả nợ, disable đúng lúc.
  - Bước 2 nhập phân bổ gốc/lãi/phí, ngày thanh toán, phương thức, ghi chú.
  - Tự điền số tiền theo kỳ nhưng cho phép thanh toán một phần.
  - Validation inline: hợp đồng/kỳ bắt buộc, số tiền từng phần không âm, tổng > 0, ngày thanh toán bắt buộc, ngày filter hợp lệ.
  - Nếu có dữ liệu còn phải trả của kỳ, cảnh báo/không cho tổng vượt phần còn lại ở frontend; backend vẫn xử lý nguồn cuối.
  - Hiển thị tổng realtime và số còn phải trả.
  - Error backend thân thiện, không lộ chi tiết hạ tầng.
- Thêm payment receipt drawer khi click giao dịch:
  - Mã thanh toán, mã giao dịch, hợp đồng, hồ sơ, kỳ, ngày, phương thức, tổng và phân bổ.
  - CTA “Xem hợp đồng” điều hướng về contract workspace.
  - Hỗ trợ Escape, focus-visible, khóa scroll nền và reduced motion.
- Giữ export danh sách với đúng filter ngày hiện tại; không thêm endpoint mới.

## Critical files

- `src/features/payments/pages/PaymentList.tsx` — thay đổi chính.
- `src/api/thanhtoan.api.ts` — giữ DTO/API; dùng `getByHopDong` nếu cần chi tiết.
- `src/api/hopdong.api.ts` — tải hợp đồng và lịch trả nợ.
- `src/api/export.api.ts` — export giao dịch.
- `src/components/common/{Table,Modal,StatusBadge,StatTile,PageHeader,SectionCard,FilterBar,Input,Select,Loading,Button,ExportButton}.tsx` — tái sử dụng.
- `backend/src/QuanLyTinDung.Api/Controllers/ThanhToanController.cs` — chỉ đối chiếu business rules, không sửa trong scope.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj`.
- Kiểm tra KPI, search, filter ngày/kênh, reset filter, pagination và export.
- Kiểm tra loading/error/retry/empty states.
- Kiểm tra chọn hợp đồng, tải kỳ chưa thanh toán, chọn kỳ tự điền tiền và thanh toán một phần.
- Kiểm tra validation số tiền âm/0, ngày sai, overpayment và lỗi backend.
- Kiểm tra payment receipt drawer, điều hướng hợp đồng, permission tạo thanh toán, Escape, keyboard focus, reduced motion và responsive mobile.
