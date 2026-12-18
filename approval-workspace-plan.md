# Context

Nâng cấp trang Phê duyệt từ layout CRUD (StatTile, Table, Modal) thành decision workspace enterprise: làm nổi bật hàng chờ, mức độ ưu tiên, tổng hạn mức, kết quả thẩm định và hành động quyết định. Không thay đổi API, route, permission hay quy tắc nghiệp vụ.

# Approach

- Chỉ thay đổi `src/features/approval/pages/ApprovalList.tsx`, tái sử dụng các API và common components hiện có; không thêm dependency hay sửa backend.
- Giữ nguyên API tải danh sách `CHO_PHE_DUYET`, payload `pheDuyetApi.create`, convert lãi suất phần trăm sang decimal, permission `PERM.APPROVE_LOAN`, modal chi tiết và trạng thái backend.
- Thay table bằng bố cục responsive hai cột: queue cards bên trái và decision brief của hồ sơ được chọn bên phải. Card hiển thị mã, khách hàng, sản phẩm, số tiền, kỳ hạn, ngày tạo, trạng thái và mức ưu tiên theo tuổi hồ sơ; card active có border/shadow jade.
- Thêm KPI: số hồ sơ chờ, tổng đề nghị vay, số hồ sơ có thẩm định, kỳ hạn trung bình; chỉ tính từ `loans[]`, không tạo dữ liệu giả.
- Decision brief hiển thị số tiền lớn, thông tin khoản vay, appraisal summary khi đã tải, CTA mở quyết định và xem chi tiết; có empty state rõ ràng.
- Nâng modal quyết định với context hồ sơ, khối tóm tắt/appraisal, lựa chọn quyết định trực quan, validation client theo quyết định (duyệt cần số tiền/lãi suất hợp lệ; từ chối cần lý do; bổ sung cần điều kiện), footer có nhãn hành động theo decision.
- Làm modal chi tiết trực quan hơn bằng timeline nhẹ, không gọi API mới.
- Dùng motion có mục đích dưới `motion-safe`: stagger KPI/queue cards, transition card active, fade/translate brief; không gradient trang trí, glassmorphism hay animation liên tục.
- Loading/empty/error không làm mất toàn bộ layout; mobile xếp một cột, không horizontal scroll.

# Critical files

- `src/features/approval/pages/ApprovalList.tsx` — toàn bộ thay đổi giao diện/state.
- Contract: `src/api/hosovay.api.ts`, `src/api/thamdinh.api.ts`, `src/api/pheduyet.api.ts`.
- Components: `src/components/common/StatusBadge.tsx`, `Button.tsx`, `Modal.tsx`, `PageHeader.tsx`, `SectionCard.tsx`, `StatTile.tsx`, `Input.tsx`, `Select.tsx`.

# Verification

- Chạy `npm run build` và `npm run lint`.
- Kiểm tra có dữ liệu, rỗng, loading, lỗi tải; chọn card; brief; mở chi tiết; mở form quyết định.
- Kiểm tra duyệt, từ chối, yêu cầu bổ sung; validation client và payload API.
- Kiểm tra responsive, keyboard focus, aria state, reduced motion và không mất focus khi nhập.
