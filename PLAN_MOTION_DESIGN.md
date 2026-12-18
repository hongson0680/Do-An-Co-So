# Motion Design System — Implementation Plan

## Context

Ứng dụng quản lý tín dụng hiện dùng React 18 + TypeScript + Vite + Tailwind CSS + React Router DOM, không có thư viện animation chuyên dụng. Motion hiện đã có một nền tảng CSS trong [src/index.css](src/index.css): các keyframe `page-enter`, `modal-in`, `menu-in`, `chart-rise`, `backdrop-in`, `drawer-in`; các token duration/easing cơ bản; và hỗ trợ `prefers-reduced-motion`. Một số shared component đã có transition/loading như [Button.tsx](src/components/common/Button.tsx), [Modal.tsx](src/components/common/Modal.tsx), [Loading.tsx](src/components/common/Loading.tsx), [Skeleton.tsx](src/components/common/Skeleton.tsx), [ExportButton.tsx](src/components/common/ExportButton.tsx), [PrivateLayout.tsx](src/layouts/PrivateLayout.tsx).

Mục tiêu là hoàn thiện trải nghiệm chuyển động theo hướng Premium Enterprise Banking: tinh tế, nhất quán, có mục đích, phản hồi nhanh và không ảnh hưởng API, permission, routing semantics hoặc business logic. Không cài thêm animation library trong phạm vi mặc định; ưu tiên CSS-first và shared component primitives.

## Design constraints

- Giữ nền Deep Navy + Teal hiện tại và token-based styling.
- Không viết lại toàn bộ giao diện hoặc thay đổi kiến trúc ứng dụng.
- Không đưa animation vào API/service/store/business rule.
- Chỉ animate `transform`/`opacity` khi có thể; tránh layout shift.
- Exit nhanh hơn enter; không chặn thao tác trong lúc animation chạy.
- Mọi motion phải có reduced-motion fallback.
- Dữ liệu tài chính, trạng thái nghiệp vụ và kết quả backend phải ổn định; không hiển thị success trước khi backend xác nhận.
- Không stagger từng row của bảng lớn hoặc dùng decorative continuous motion.

## Phases

### Phase 1 — Foundation Motion

**Mục tiêu:** tạo nền tảng token và pattern dùng chung trước khi mở rộng từng trang.

1. Mở rộng motion tokens trong [src/index.css](src/index.css): duration `fast`, `standard`, `component`, `page`, `data`; easing enter/exit/standard/linear; distance và stagger tokens.
2. Chuẩn hóa các keyframe semantic: page enter/exit, fade/scale, slide, backdrop, shimmer, validation reveal, success checkmark, toast, progress.
3. Chuẩn hóa class/preset để tránh arbitrary duration/easing rải rác trong JSX.
4. Bảo toàn và tăng cường `prefers-reduced-motion`; reduced motion phải tắt/reduce motion nhưng không ẩn content.
5. Chuẩn hóa button, input, select, icon-button, focus ring, disabled và pressed states trong shared components.
6. Nâng cấp [Skeleton.tsx](src/components/common/Skeleton.tsx) thành shimmer/pulse nhẹ, giữ kích thước ổn định để tránh CLS.
7. Kiểm tra build, TypeScript, reduced-motion, keyboard focus và các trạng thái loading/error hiện tại.

**Files trọng tâm:** `src/index.css`, `src/components/common/Button.tsx`, `Input.tsx`, `Select.tsx`, `Skeleton.tsx`, `Loading.tsx`.

**Gate chuyển phase:** build xanh; shared controls không đổi behavior; không có layout shift rõ ràng; reduced-motion vẫn usable.

### Phase 2 — Navigation & Layout

**Mục tiêu:** làm chuyển trang và navigation nhất quán, không làm chậm route hoặc mất focus.

1. Hoàn thiện Fade + Slide page transition tại [PrivateLayout.tsx](src/layouts/PrivateLayout.tsx), render route mới ngay và chỉ animate presentation.
2. Nâng cấp sidebar collapse/expand và mobile drawer slide/backdrop; giữ nguyên breakpoint, menu và permission logic.
3. Thêm animated active indicator cho [Sidebar.tsx](src/components/layout/Sidebar.tsx) bằng transform/opacity, không đổi kích thước layout.
4. Chuẩn hóa dropdown reveal/exit cho Select và ExportButton; restore focus về trigger khi đóng.
5. Bổ sung submenu/tab indicator/breadcrumb transitions nếu component tương ứng tồn tại; nếu chưa có, tạo pattern CSS dùng chung thay vì dựng lại navigation.
6. Thêm tooltip reveal có keyboard/focus support, không phụ thuộc hover בלבד.
7. Kiểm tra Escape, focus-visible, mobile overlay, back navigation và redirect permission.

**Files trọng tâm:** `src/layouts/PrivateLayout.tsx`, `src/components/layout/Sidebar.tsx`, `Header.tsx`, `NotificationBell.tsx`, `src/components/common/Select.tsx`, `ExportButton.tsx`; route files chỉ chỉnh presentation nếu thật sự cần.

**Gate chuyển phase:** mọi route protected vẫn hoạt động; sidebar/menu không mất item; keyboard navigation và mobile navigation đúng; transition không trì hoãn navigation.

### Phase 3 — Data & Business Interaction

**Mục tiêu:** phản hồi trực quan cho dữ liệu và thao tác nghiệp vụ mà không animate sai trạng thái.

1. Thêm modal scale + fade có exit animation trong [Modal.tsx](src/components/common/Modal.tsx) bằng mounted/open separation; giữ Escape, backdrop, focus restore và aria.
2. Chuẩn hóa drawer slide in/out cho các detail drawer, đặc biệt [LoanList.tsx](src/features/loans/pages/LoanList.tsx), không thay đổi fetch hoặc update logic.
3. Bổ sung accordion expand/collapse và validation reveal cho form dùng chung, ưu tiên height-safe pattern hoặc grid/transform phù hợp để hạn chế layout shift.
4. Thêm table row hover/selection transition, bulk-action toolbar reveal, pagination/content replacement transition; không stagger toàn bộ row.
5. Chuẩn hóa loading button, skeleton, empty/error state và API feedback; success chỉ xuất hiện sau response thành công.
6. Bổ sung Toast slide in/out dùng shared component/provider nếu project chưa có, với `aria-live="polite"`, không steal focus và có retry/error path.
7. Thêm success checkmark, status badge transition, notification badge transition.
8. Kiểm tra chart entrance animation ở Dashboard: chạy một lần hoặc theo data replacement có kiểm soát, 400–700ms tối đa, đọc được ngay khi reduced motion.
9. Thêm progress indicator chỉ phản ánh tiến trình thật; không dùng fake infinite progress cho nghiệp vụ.

**Files trọng tâm:** `Modal.tsx`, `Loading.tsx`, `Skeleton.tsx`, `Table.tsx`, `StatTile.tsx`, `StatusBadge.tsx`, `FilterBar.tsx`, `NotificationBell.tsx`, `Dashboard.tsx`, các page dùng table/form/drawer.

**Gate chuyển phase:** API success/error/loading semantics không thay đổi; bảng lớn không jank; modal/drawer focus đúng; dữ liệu tiền tệ không nhảy hoặc animate liên tục; toast không che focus.

### Phase 4 — Premium Polish

**Mục tiêu:** rà soát toàn hệ thống và tinh chỉnh chất lượng cảm nhận sau khi các pattern chính đã ổn định.

1. Thêm subtle card fade-in/hover theo nhóm nội dung chính, giới hạn 1–2 motion focal points/view.
2. Thêm restrained scroll reveal chỉ cho section/page-level content phù hợp, không dùng cho từng bảng row và không làm content bị ẩn khi reduced motion.
3. Thêm image reveal cho hình ảnh có thật và giữ kích thước placeholder; không thêm decorative photo effect không cần thiết cho màn hình nghiệp vụ.
4. Tinh chỉnh icon transition, focus ring, table selection, pagination và status changes theo cùng token/easing.
5. Rà soát toàn bộ arbitrary animation/transition values để loại bỏ inconsistency.
6. Kiểm tra Deep Navy + Teal contrast ở hover/focus/disabled/success/error states.
7. Render và kiểm tra thực tế ở desktop, tablet, mobile; kiểm tra keyboard-only và `prefers-reduced-motion`.
8. Chạy final motion quality audit: page transition, sidebar, dropdown, modal/drawer, loading, table, chart, toast, status badge và các hiệu ứng thừa/lặp.

**Gate hoàn tất:** motion đồng nhất toàn app; không phát hiện behavior regression; không có animation gây cản trở thao tác, layout shift, focus loss hoặc thông tin nghiệp vụ sai lệch.

## Reusable implementation approach

- CSS-first motion tokens và keyframes trong `src/index.css`.
- Shared components giữ trách nhiệm presentation-only.
- Nếu cần presence/exit, dùng state `mounted` tách khỏi `open`; không unmount ngay trước exit.
- Route transition dùng `location.pathname`/existing layout lifecycle, không chờ animation để đổi route.
- Motion state luôn độc lập với API state: loading/success/error vẫn do response nghiệp vụ quyết định.
- Không thêm Framer Motion/GSAP trừ khi một requirement cụ thể không thể thực hiện đáng tin cậy bằng CSS; nếu phát sinh, đánh giá dependency và bundle impact trước.

## Verification checklist

Sau mỗi phase:

- `npm run build`
- Kiểm tra TypeScript và lint nếu khả dụng.
- Chạy ứng dụng thực tế và kiểm tra các route chính.
- Test 390px, tablet và desktop.
- Test keyboard: Tab, Shift+Tab, Enter, Space, Escape.
- Test `prefers-reduced-motion: reduce`.
- Test modal/drawer/dropdown focus restore.
- Test API loading, success, error, retry và disabled states.
- Kiểm tra không có horizontal overflow, CLS hoặc animation trên `width/height/top/left` gây reflow.
- Đối chiếu business behavior: routing, permissions, API payload, status transition, payment/approval flows không thay đổi.

Final report cần nêu rõ phase đã hoàn thành, files đã thay đổi, verification commands/results, các phần chưa thể kiểm tra và mọi trade-off motion còn lại.
