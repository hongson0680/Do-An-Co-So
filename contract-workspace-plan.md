# Nâng cấp trang Hợp đồng thành contract servicing workspace

## Context

Trang Hợp đồng hiện đã kết nối tạo hợp đồng, giải ngân, xem lịch trả nợ và tạo thanh toán, nhưng toàn bộ workflow đang dồn vào một bảng và các modal lớn. Người vận hành khó quét nhanh danh mục, chưa có snapshot dư nợ/trạng thái, trạng thái lỗi tải chưa rõ, giải ngân dùng `confirm()` và form tạo/thanh toán thiếu validation inline. Mục tiêu là tạo workspace vận hành hợp đồng theo Ledger / Institutional Banking trong `DESIGN.md`, giữ nguyên route, API, permission và business rules backend.

## Recommended approach

- Tập trung thay đổi trong `src/features/contracts/pages/ContractList.tsx`; giữ `hopDongApi`, `thanhToanApi`, `exportApi`, deep-link `?maHopDong=`, route và permission hiện tại.
- Giữ đúng backend contract:
  - Tạo hợp đồng chỉ từ hồ sơ `DA_PHE_DUYET`.
  - Ngày đáo hạn phải sau ngày bắt đầu.
  - Giải ngân gọi `POST /hopdong/{id}/giai-ngan`.
  - Lịch trả nợ lấy từ `GET /hopdong/{id}/lich-tra-no`.
  - Thanh toán dùng `thanhToanApi.create` với các trường gốc/lãi/phí hiện có.
- Nâng portfolio snapshot:
  - Tổng hợp đồng.
  - Hợp đồng hoạt động.
  - Chưa giải ngân.
  - Quá hạn / quá hạn 30 / quá hạn 60.
  - Tổng tiền gốc và tổng phải trả trên dữ liệu tải hiện tại, ghi rõ phạm vi.
  - Không tạo số liệu so sánh giả.
- Nâng bảng danh mục:
  - Hiển thị số hợp đồng, mã hồ sơ, tiền gốc, lãi suất, ngày đáo hạn và ngày giải ngân.
  - StatusBadge dùng `TRANG_THAI_HOP_DONG`.
  - Cột cảnh báo ngày đáo hạn/giải ngân nếu có thể tính từ dữ liệu hiện tại.
  - Row click mở contract profile drawer; nút giải ngân và xem chi tiết không bị ảnh hưởng bởi row click.
  - Có phân trang client-side hoặc dùng pageSize 500 hiện có, filter trạng thái và search theo số hợp đồng/mã hồ sơ.
- Thêm contract profile drawer thay cho việc bắt người dùng mở modal lớn ngay:
  - Thông tin hợp đồng, hồ sơ, tiền gốc, lãi suất, ngày bắt đầu/đáo hạn, ngày giải ngân, tổng phải trả.
  - CTA giải ngân nếu chưa giải ngân và có permission `DISBURSE`.
  - Section lịch trả nợ có loading/error/empty state, export lịch trả nợ và tổng gốc/lãi/phạt.
  - Mỗi kỳ có status, ngày đến hạn, tổng kỳ và CTA tạo thanh toán khi chưa thanh toán.
  - Drawer hỗ trợ Escape, focus-visible và khóa scroll nền.
- Thay giải ngân `confirm()` bằng modal xác nhận nội bộ:
  - Hiển thị số hợp đồng, số tiền gốc, hồ sơ liên kết.
  - Nêu rõ thao tác chuyển hồ sơ sang trạng thái đã giải ngân.
  - Có loading, lỗi backend thân thiện và reload contract detail/list sau khi thành công.
- Nâng form tạo hợp đồng:
  - Group theo hồ sơ đã phê duyệt và thời hạn hợp đồng.
  - Validation inline: hồ sơ bắt buộc; ngày bắt đầu bắt buộc; ngày đáo hạn bắt buộc và phải sau ngày bắt đầu.
  - Disable khi danh sách hồ sơ đang tải/rỗng; hiển thị lỗi tải hồ sơ.
  - Giữ reload danh sách hồ sơ đã phê duyệt sau khi tạo thành công.
- Nâng payment modal:
  - Validation số tiền gốc/lãi/phí không âm, tổng thanh toán > 0, ngày thanh toán hợp lệ.
  - Không cho thanh toán vượt phần phải trả của kỳ nếu dữ liệu lịch cho phép xác định; nếu không đủ dữ liệu, chỉ validate không âm và tổng > 0.
  - Hiển thị tổng tiền realtime, trạng thái kỳ và lỗi inline.
  - Sau thanh toán reload lịch trả nợ và danh sách hợp đồng.
- Error/empty/loading:
  - Error riêng cho danh sách hợp đồng, hồ sơ được duyệt và lịch trả nợ.
  - Nút retry rõ ràng.
  - Empty state theo filter.
  - Không để lỗi tải hiển thị như danh sách rỗng.
- Bám design system:
  - Paper canvas, white work surfaces, ink contract header, semantic jade/amber/red.
  - Tabular numerals cho tiền, lãi suất, kỳ và ngày.
  - Không gradient/glassmorphism, không animation dàn trải; dùng motion-safe cho drawer/modal và reduced motion.

## Critical files

- `src/features/contracts/pages/ContractList.tsx` — thay đổi chính.
- `src/api/hopdong.api.ts` — giữ interface/API; có thể bổ sung type cục bộ cho field DTO đã backend trả về nếu cần, không đổi endpoint.
- `src/api/thanhtoan.api.ts` — giữ DTO thanh toán.
- `src/api/export.api.ts` — dùng export hợp đồng/lịch trả nợ.
- `src/utils/constants.ts` — mapping trạng thái hợp đồng/thanh toán.
- `src/components/common/{Table,Modal,StatusBadge,StatTile,PageHeader,SectionCard,FilterBar,Input,Select,Loading,Button,ExportButton}.tsx` — tái sử dụng.
- `backend/src/QuanLyTinDung.Api/Controllers/HopDongController.cs` — chỉ đối chiếu business rules, không sửa trong scope.

## Verification

- Chạy `npm run build` và `npm run lint`.
- Chạy `dotnet test .\\backend\\tests\\QuanLyTinDung.Tests\\QuanLyTinDung.Tests.csproj`.
- Kiểm tra contract list, KPI, filter/search, pagination và export.
- Kiểm tra tạo hợp đồng với ngày sai/thiếu hồ sơ và lỗi backend.
- Kiểm tra mở drawer qua row/deep-link, tải lịch trả nợ, retry, export lịch và empty state.
- Kiểm tra xác nhận giải ngân, permission `DISBURSE`, reload trạng thái và lỗi backend.
- Kiểm tra tạo thanh toán, validation số tiền/ngày, reload lịch và responsive mobile, Escape, keyboard focus, reduced motion.
