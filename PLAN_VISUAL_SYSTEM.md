# QLTD Bank Enterprise Banking Visual System — Implementation Plan

## Context

Ứng dụng hiện đã có nền Deep Navy + Teal, Be Vietnam Pro, Tailwind và các motion tokens, nhưng visual language vẫn được áp dụng không đồng đều giữa các trang và shared components. Mục tiêu là áp dụng một visual system riêng cho QLTD Bank trên toàn bộ giao diện hiện tại, lấy tinh thần enterprise banking chuyên nghiệp làm tham chiếu nhưng không sao chép nhận diện, logo, tài sản hoặc bố cục độc quyền của BIDV.

Đây là nâng cấp visual layer theo từng phase, không xóa giao diện cũ, không viết lại kiến trúc, không thay đổi API, routing, permission, state nghiệp vụ hoặc business logic.

## Visual direction

- **Brand character:** QLTD Bank — vận hành tín dụng rõ ràng, đáng tin cậy, có chiều sâu dữ liệu.
- **Palette:** Deep Navy cho navigation/authority; Teal/Jade cho primary action, progress và positive states; Paper/Silver cho nền; semantic red/amber/green cho trạng thái nghiệp vụ.
- **Typography:** Giữ Be Vietnam Pro để tối ưu tiếng Việt; dùng scale rõ cho page title, section title, body, metadata và tabular numbers.
- **Layout:** Desktop-first operational console với sidebar ổn định, content max-width 1440px, spacing 4/8px và trật tự dashboard ưu tiên: KPI tổng quan + cảnh báo/việc cần xử lý trước, biểu đồ/phân bổ ở lớp tiếp theo, bảng chi tiết và dữ liệu dài ở phía dưới.
- **Surfaces:** Border nhẹ, panel shadow có kiểm soát, radius nhất quán; tránh gradient/blur/trang trí dư thừa.
- **Content hierarchy:** Mọi trang ưu tiên bối cảnh và hành động trước dữ liệu chi tiết: page title/actions → KPI hoặc trạng thái cần chú ý → filter/tìm kiếm → nội dung chính → bảng/chi tiết phụ. Dữ liệu tiền tệ dùng tabular numerals, không animate liên tục.
- **Motion:** Giữ motion system hiện tại; chỉ dùng để phản hồi thao tác, thể hiện hierarchy và trạng thái.

## Phase 1 — Foundation Visual Tokens

1. Chuẩn hóa semantic color tokens trong [src/index.css](src/index.css) và [tailwind.config.js](tailwind.config.js): ink, navy, jade, paper, surface, text, muted, border, success, warning, danger.
2. Tạo semantic typography/spacing/elevation/radius rules bằng utility hoặc component classes, giảm raw hex và utility rời rạc trong JSX.
3. Chuẩn hóa base styles: body background, default text, focus ring, scrollbar, selection, table numbers và form controls.
4. Rà soát motion token hiện có để không tạo visual inconsistency giữa visual và motion system.
5. Không thay đổi nội dung, API, component contract hoặc data shape.

**Files trọng tâm:** `src/index.css`, `tailwind.config.js`, `src/components/common/Button.tsx`, `Input.tsx`, `Select.tsx`, `StatusBadge.tsx`.

**Gate:** build thành công; contrast cơ bản đạt; focus visible; tất cả shared controls giữ nguyên behavior.

## Phase 2 — Navigation & Application Chrome

1. Nâng cấp [Sidebar.tsx](src/components/layout/Sidebar.tsx) theo hierarchy QLTD: brand block, group labels, active state, collapsed state, hover/focus và mobile overlay.
2. Nâng cấp [Header.tsx](src/components/layout/Header.tsx): app identity, user menu, notification affordance, sticky border/elevation và responsive density.
3. Chuẩn hóa [PrivateLayout.tsx](src/layouts/PrivateLayout.tsx): content gutters, max-width, page background, sidebar offset và mobile spacing.
4. Chuẩn hóa page heading pattern trong [PageHeader.tsx](src/components/common/PageHeader.tsx): title, subtitle, eyebrow/icon và actions; bỏ khác biệt không cần thiết giữa các trang.
5. Xác định tab/breadcrumb pattern nếu thực tế component/page đang dùng; chỉ thêm shared pattern khi có use case, không dựng UI giả.

**Gate:** mọi route và permission giữ nguyên; navigation desktop/mobile không mất item; layout không overflow ở mobile.

## Phase 3 — Data, Forms & Business Surfaces

1. Chuẩn hóa [SectionCard.tsx](src/components/common/SectionCard.tsx), [StatTile.tsx](src/components/common/StatTile.tsx), [Table.tsx](src/components/common/Table.tsx), [EmptyState.tsx](src/components/common/EmptyState.tsx) theo hierarchy surface/card/table.
2. Thiết lập table density, header, row hover/selection, pagination, numeric alignment, status/badge semantics và empty/error/loading states.
3. Chuẩn hóa [FilterBar.tsx](src/components/common/FilterBar.tsx), `Input`, `Select`, date/search controls và validation states.
4. Nâng cấp [Modal.tsx](src/components/common/Modal.tsx), detail drawer và confirmation surfaces: backdrop, title/action hierarchy, footer, focus và responsive width.
5. Chuẩn hóa Dashboard: KPI tiles, chart panels, progress, alert/attention panels, top customer table; giữ nguyên công thức và dữ liệu.
6. Áp dụng pattern đồng nhất cho các feature pages: customers, loans, appraisal, approval, contracts, payments, products, branches, users, audit, notifications, collateral và documents.

**Gate:** không thay đổi API calls, payloads, status mapping, permission checks hoặc form submit behavior; build và kiểm tra các trang chính.

## Phase 4 — Premium Polish & Consistency Audit

1. Rà soát toàn bộ raw color, radius, shadow, padding, font size và transition còn lệch token; thay theo semantic rules.
2. Tinh chỉnh empty/error/success/loading states và responsive breakpoints trên desktop/tablet/mobile.
3. Chỉ giữ card hover/scroll/image reveal khi phục vụ hierarchy hoặc feedback; không thêm decoration đại trà.
4. Kiểm tra Deep Navy + Teal ở light surfaces, dark navigation, status states và focus states.
5. Kiểm tra keyboard, reduced motion, contrast, tabular numbers, long labels, mobile touch targets và no-horizontal-scroll.
6. Chụp/kiểm tra thực tế từng route nếu môi trường chạy được; sửa các inconsistency còn lại.

## Reuse and safety rules

- Ưu tiên sửa shared components trước khi sửa từng page.
- Không xóa component cũ nếu vẫn có consumer; thay đổi theo incremental visual overrides.
- Không đưa logic nghiệp vụ vào design tokens hoặc visual primitives.
- Không sao chép BIDV logo, brand assets, exact colors, copy hoặc page structure.
- Có thể bổ sung ảnh internet cho trang chủ hoặc các trang có nhu cầu hình ảnh, nhưng chỉ dùng nguồn stock/royalty-safe hoặc URL/asset được phép sử dụng; không dùng ảnh, logo hoặc tài sản độc quyền của BIDV. Ảnh phải có `alt`, tỷ lệ khung ổn định, fallback khi tải lỗi và không gây layout shift.
- Ảnh chỉ phục vụ hierarchy/câu chuyện sản phẩm, không thêm ảnh trang trí đại trà; ưu tiên hero/feature visual có overlay Deep Navy/Teal phù hợp nhận diện QLTD Bank.
- Giữ Be Vietnam Pro và motion foundation hiện tại trừ khi có lỗi cụ thể.
- Mọi phase phải build được trước khi chuyển phase.

## Verification

Sau mỗi phase:

- Chạy `npm run build`.
- Chạy `npm run lint` nếu cấu hình hiện tại hỗ trợ ổn định.
- Kiểm tra route public/login và các route protected chính.
- Kiểm tra desktop, tablet và mobile 390px.
- Kiểm tra keyboard/focus, `prefers-reduced-motion`, contrast và responsive overflow.
- Kiểm tra business invariants: API request/response, permission, routing, form submit, status transitions và financial values không đổi.
- Final audit ghi rõ files thay đổi, phase hoàn thành, build/lint result và các phần không thể kiểm tra trực quan.
