# Nâng cấp trang Hồ sơ vay thành loan workspace

## Context

Trang Hồ sơ vay hiện đang tập trung vào một table CRUD với filter và drawer chi tiết. Mục tiêu là tạo một workspace nghiệp vụ có chiều sâu: người dùng nhìn được hàng đợi hồ sơ, mức độ ưu tiên, phân bố trạng thái, giá trị danh mục và vòng đời của một hồ sơ mà không phải mở nhiều màn hình. Đây là bước tiếp theo sau Decision Workspace của trang Phê duyệt.

Không thay đổi route, API contract, permission, trạng thái backend hoặc luồng deep-link `?maHoSo=`.

## Recommended approach

### 1. Giữ nền tảng nghiệp vụ hiện có

- Tiếp tục dùng `hoSoVayApi`, `sanPhamVayApi`, `khachHangApi`, `exportApi`.
- Giữ filter server-side theo từ khóa/trạng thái, pagination, export, đổi trạng thái, tạo hồ sơ và deep-link từ notification.
- Tái sử dụng `PageHeader`, `StatTile`, `FilterBar`, `StatusBadge`, `Modal`, `Button`, `Input`, `Select`.
- Giữ drawer chi tiết hiện có nhưng tổ chức lại thành các vùng thông tin có hierarchy rõ.

### 2. Thay table thuần bằng danh sách hồ sơ có ngữ cảnh

- Giữ table ở desktop để phù hợp dữ liệu nhiều dòng, nhưng cải thiện row hierarchy:
  - Mã hồ sơ dạng mono và trạng thái nổi bật.
  - Khách hàng + sản phẩm trong cùng một identity block.
  - Số tiền dùng tabular nums, nhấn mạnh bằng typography.
  - Cột tuổi hồ sơ/SLA dựa trên `ngayTao` hoặc `ngayNop`, không tạo dữ liệu giả.
  - Action group rõ: xem chi tiết, đổi trạng thái.
- Trên mobile chuyển thành card list để tránh bảng bị nén và horizontal scroll.
- Row/card active khi mở chi tiết; hover/focus có border và nền nhẹ, không animation phô trương.

### 3. Bổ sung vùng portfolio snapshot

- Giữ 4 KPI nhưng làm có ý nghĩa hơn từ dữ liệu hiện có:
  - Tổng hồ sơ theo bộ lọc.
  - Đang xử lý.
  - Đã phê duyệt/giải ngân.
  - Tổng giá trị đề nghị trong trang hiện tại.
- Thêm một thanh phân bố trạng thái compact bên dưới KPI, chỉ tính các trạng thái có trong `loans[]`, màu theo `TRANG_THAI_HO_SO`.
- Không gọi API mới, không hiển thị số liệu giả.

### 4. Nâng create modal và validation

- Giữ các field hiện tại nhưng thêm grouping: người vay, sản phẩm, khoản vay.
- Thêm validation client trước khi gọi API:
  - bắt buộc chọn khách hàng và sản phẩm;
  - số tiền > 0 và không vượt giới hạn an toàn của `DECIMAL(18,2)`;
  - kỳ hạn > 0;
  - mục đích vay không rỗng;
  - thông báo lỗi inline thân thiện, không để lộ lỗi SQL thô.
- Hiển thị helper text rõ ràng cho số tiền và kỳ hạn.
- Reset lỗi khi mở lại modal/đổi dữ liệu.

### 5. Nâng drawer chi tiết thành hồ sơ nghiệp vụ

- Header dark giữ mã hồ sơ, khách hàng, trạng thái, số tiền đề nghị và CTA đổi trạng thái nếu có quyền.
- Giữ các section khách hàng, sản phẩm, khoản vay và tiến trình nhưng chuẩn hóa khoảng cách/typography.
- Timeline dùng các trạng thái hợp lệ hiện có, đánh dấu bước hiện tại, bước hoàn tất và bước tiếp theo.
- Thêm “next action” theo trạng thái (ví dụ: gửi thẩm định, mở hàng chờ phê duyệt, lập hợp đồng) dưới dạng thông tin/CTA route thật khi permission cho phép; không tạo endpoint mới.
- Giữ loading/error/empty state trong drawer và hỗ trợ Escape như hiện tại.

### 6. Motion và visual direction

- Stagger nhẹ cho KPI và trạng thái summary.
- Page-enter cho list/table và drawer.
- Transition active row, progress bars và CTA.
- Tôn trọng `motion-safe`/reduced motion.
- Không dùng ảnh nền, glassmorphism, gradient trang trí hoặc icon ngẫu nhiên; ưu tiên navy/jade/amber/red theo nghĩa nghiệp vụ.

## Critical files

- `src/features/loans/pages/LoanList.tsx` — thay đổi chính.
- `src/api/hosovay.api.ts` — giữ contract và trạng thái.
- `src/utils/constants.ts` — mapping trạng thái và màu.
- `src/components/common/{Table,FilterBar,Modal,StatusBadge,StatTile,PageHeader,Input,Select,DetailSection}.tsx` — patterns cần tái sử dụng.
- `backend/src/QuanLyTinDung.Api/Controllers/HoSoVayController.cs` — chỉ đối chiếu validation, không sửa trong phạm vi nâng cấp UI.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj` để bảo đảm backend không bị ảnh hưởng.
- Kiểm tra list có dữ liệu, empty, loading, lỗi tải, filter, pagination, export.
- Kiểm tra create modal với dữ liệu hợp lệ và từng lỗi validation; kiểm tra lỗi backend thân thiện.
- Kiểm tra drawer từ row click, nút Eye và deep-link notification; đổi trạng thái theo quyền.
- Kiểm tra desktop/mobile, keyboard focus, Escape, aria labels, reduced motion và không horizontal scroll.
