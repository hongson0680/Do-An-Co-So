# Nâng cấp trang Khách hàng thành customer workspace

## Context

Trang Khách hàng hiện là table CRUD với filter và modal thêm/sửa. Mục tiêu của bước tiếp theo là nâng thành một customer profile workspace: người dùng nhìn được chất lượng danh mục khách hàng, phân bố rủi ro, thông tin nhận diện rõ hơn và thao tác quản trị an toàn hơn. Không thay đổi route, API contract, permission hoặc backend.

## Recommended approach

- Tập trung thay đổi trong `src/features/customers/pages/CustomerList.tsx`, tái sử dụng `khachHangApi`, `exportApi`, `Table`, `Pagination`, `FilterBar`, `Modal`, `StatusBadge`, `PageHeader`, `SectionCard`, `StatTile`, `Input`, `Select`.
- Giữ nguyên filter server-side, pagination, export, tạo/cập nhật/xóa khách hàng và permission `CREATE_CUSTOMER`, `EDIT_CUSTOMER`, `DELETE_CUSTOMER`.
- Cải thiện snapshot danh mục:
  - Tổng khách hàng theo bộ lọc.
  - Cá nhân/doanh nghiệp tính từ dữ liệu hiện tại thay vì chỉ hiển thị khi filter tương ứng.
  - Phân bố rủi ro thấp/trung bình/cao.
  - Có thể hiển thị tỷ lệ hoặc số lượng theo trang hiện tại, ghi rõ phạm vi dữ liệu.
- Nâng danh sách:
  - Identity block gồm avatar initials, họ tên, mã khách hàng và giấy tờ.
  - Contact block gọn, fallback `—` rõ ràng.
  - Risk badge có emphasis và ngày cập nhật gần nhất.
  - Giữ table desktop; trên mobile tránh tràn ngang bằng card-friendly rendering hoặc cho phép cuộn có chủ đích.
  - Thêm row click để mở customer profile drawer, không phá action edit/delete.
- Thêm customer profile drawer:
  - Header với initials, họ tên, loại khách hàng và mức rủi ro.
  - Khối thông tin định danh/liên hệ/địa chỉ/nghề nghiệp.
  - Metadata ngày tạo/ngày cập nhật.
  - Empty state nếu dữ liệu tùy chọn chưa có.
  - CTA sửa hồ sơ nếu có quyền.
  - Deep-link chưa có trong API hiện tại nên không thêm route/API mới.
- Nâng modal tạo/sửa:
  - Group field theo định danh, liên hệ và hồ sơ cá nhân.
  - Validation client: họ tên bắt buộc, giấy tờ bắt buộc và chỉ gồm ký tự hợp lệ, email đúng định dạng nếu có, số điện thoại hợp lệ nếu có.
  - Error inline theo field hoặc message thân thiện; giữ mapping lỗi duplicate email/giấy tờ hiện có.
  - Reset lỗi khi mở modal/chỉnh field.
- Nâng xóa an toàn:
  - Thay `confirm()` bằng modal xác nhận nội bộ, hiển thị tên khách hàng và cảnh báo thao tác không hoàn tác.
  - Giữ permission và gọi đúng `khachHangApi.delete`.
- Motion: stagger KPI, active row/drawer transition, focus states, `motion-safe`; không gradient trang trí/glassmorphism.

## Critical files

- `src/features/customers/pages/CustomerList.tsx` — thay đổi chính.
- `src/api/khachhang.api.ts` — giữ contract.
- `src/api/export.api.ts` — giữ export.
- `src/utils/constants.ts` — mapping loại khách hàng/rủi ro.
- `src/components/common/{Table,FilterBar,Modal,StatusBadge,StatTile,PageHeader,SectionCard,Input,Select}.tsx` — patterns tái sử dụng.
- `backend/src/QuanLyTinDung.Api/Controllers/KhachHangController.cs` — chỉ đối chiếu validation/backend error, không sửa trong scope.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj`.
- Kiểm tra dữ liệu có/empty/loading/error, filter, pagination và export.
- Kiểm tra profile drawer, edit, delete confirmation và permission visibility.
- Kiểm tra validation tạo/sửa, duplicate email/giấy tờ và lỗi backend.
- Kiểm tra desktop/mobile, keyboard focus, Escape, aria labels, reduced motion và không horizontal scroll ngoài vùng table có chủ đích.
