# Nâng cấp trang Tài sản bảo đảm thành collateral workspace

## Context

Trang Tài sản bảo đảm hiện đã có danh sách, filter theo loại/hồ sơ, KPI giá trị và modal CRUD. Tuy nhiên đây là dữ liệu quan trọng cho thẩm định nhưng trải nghiệm còn thiên về CRUD: KPI chưa phân biệt phạm vi dữ liệu, thiếu trạng thái pháp lý/bảo hiểm trong danh sách, lỗi tải chưa rõ, xóa dùng `confirm()` và validation form còn sơ sài. Mục tiêu là tạo một collateral portfolio workspace theo đúng Ledger / Institutional Banking trong `DESIGN.md`, không đổi route/API/permission/backend.

## Recommended approach

- Tập trung thay đổi trong `src/features/taisandambao/pages/TaiSanDamBaoList.tsx`.
- Giữ `taiSanDamBaoApi`, `hoSoVayApi`, phân trang, filter loại tài sản/hồ sơ, tạo/cập nhật/xóa và permission hiện có.
- Nâng portfolio snapshot:
  - Số lượng TSBĐ theo tổng kết quả server-side và số dòng hiện tại.
  - Tổng giá trị ước tính và tổng giá trị cho vay tối đa trên trang hiện tại, ghi rõ phạm vi.
  - Tỷ lệ LTV bình quân hoặc số tài sản pháp lý cần rà soát từ dữ liệu hiện tại, không giả số liệu.
  - Phân bố loại tài sản dạng compact nếu có dữ liệu.
- Nâng danh sách:
  - Hiển thị identity block gồm mã TSBĐ, hồ sơ liên kết, loại tài sản.
  - Nhấn mạnh giá trị ước tính và giá trị cho vay tối đa bằng tabular numerals.
  - Hiển thị LTV bằng semantic badge: an toàn/đang theo dõi/cao theo ngưỡng; không dùng màu đơn thuần.
  - Bổ sung tình trạng pháp lý và tín hiệu bảo hiểm/ngày hết hạn.
  - Click dòng mở collateral profile drawer; action edit/delete vẫn stop propagation.
  - Có loading, error + retry, empty state và filter reset.
- Thêm collateral profile drawer:
  - Header mã tài sản, loại tài sản, hồ sơ liên kết.
  - Giá trị, LTV, giá trị cho vay tối đa.
  - Chủ sở hữu, GCN/đăng ký, địa chỉ, pháp lý.
  - Định giá và bảo hiểm; cảnh báo nếu bảo hiểm đã hết hạn hoặc sắp hết hạn dựa trên ngày hiện tại, không tạo dữ liệu giả.
  - CTA sửa nếu có quyền.
- Nâng modal tạo/sửa:
  - Group theo liên kết hồ sơ, định danh tài sản, định giá & tín dụng, pháp lý/bảo hiểm.
  - Validation inline:
    - bắt buộc hồ sơ, loại tài sản và giá trị > 0;
    - LTV trong khoảng 0–1;
    - nếu có ngày hết hạn bảo hiểm thì phải có số hợp đồng bảo hiểm;
    - ngày hết hạn không được trước ngày định giá nếu cả hai có dữ liệu;
    - trường chuỗi trim khi kiểm tra.
  - Preview giá trị cho vay tối đa tiếp tục tính realtime.
  - Error backend thân thiện, không lộ lỗi SQL.
- Thay `confirm()` bằng modal xác nhận xóa hiển thị mã tài sản, loại tài sản và cảnh báo không thể hoàn tác; giữ permission/API delete.
- Motion vừa phải: drawer/modal/page-enter và focus states; không gradient/glassmorphism; không page-level horizontal scroll.

## Critical files

- `src/features/taisandambao/pages/TaiSanDamBaoList.tsx` — thay đổi chính.
- `src/api/taisandambao.api.ts` — giữ DTO, API, danh mục loại tài sản/pháp lý.
- `src/api/hosovay.api.ts` — danh sách hồ sơ liên kết.
- `src/components/common/{Table,FilterBar,Modal,StatusBadge,StatTile,PageHeader,SectionCard,Input,Select,Loading,Button}.tsx` — tái sử dụng.
- `src/utils/formatters.ts` — tiền, tỷ lệ, ngày.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj`.
- Kiểm tra dữ liệu, loading, error/retry, empty, filter, pagination và mở drawer.
- Kiểm tra create/edit validation, preview LTV, lỗi backend và delete confirmation.
- Kiểm tra ngày bảo hiểm hết hạn/sắp hết hạn, quyền edit/delete/create, keyboard focus, Escape, reduced motion và mobile layout.
