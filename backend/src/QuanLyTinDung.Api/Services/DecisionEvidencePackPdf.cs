using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Services;

public static class DecisionEvidencePackPdf
{
    public static byte[] Create(DecisionEvidencePack pack)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(1.35f, Unit.Centimetre);
                page.DefaultTextStyle(t => t.FontSize(9).FontFamily(Fonts.Calibri).FontColor("#172033"));
                page.Header().Element(header => Header(header, pack));
                page.Content().PaddingVertical(12).Column(column =>
                {
                    column.Spacing(12);
                    Section(column, "1. Tóm tắt hồ sơ", Summary(pack));
                    Section(column, "2. Thông tin khách hàng", Customer(pack.KhachHang));
                    Section(column, "3. Căn cứ thẩm định", Appraisal(pack.ThamDinh));
                    Section(column, "4. Tài sản bảo đảm", Collateral(pack));
                    Section(column, "5. Quyết định của người phê duyệt", Approval(pack.PhieuDuyet));
                    Section(column, "6. Hợp đồng và thực hiện", Contract(pack.HopDong));
                    Section(column, "7. Tài liệu liên quan", Documents(pack));
                    Section(column, "8. Timeline kiểm soát", Audit(pack));
                    Section(column, "9. Trợ lý quyết định (tham khảo)", Advisor(pack.TroLyQuyetDinh));
                    column.Item().PaddingTop(4).Text("Dữ liệu trích xuất từ hệ thống — không phải chứng từ pháp lý.")
                        .Italic().FontSize(8).FontColor("#64748B");
                });
                page.Footer().AlignCenter().Text(text =>
                {
                    text.Span("QLTD Bank Operations  •  ").FontSize(8).FontColor("#64748B");
                    text.Span("Trang ").FontSize(8);
                    text.CurrentPageNumber().FontSize(8);
                    text.Span(" / ").FontSize(8);
                    text.TotalPages().FontSize(8);
                });
            });
        });
        return document.GeneratePdf();
    }

    private static void Header(IContainer container, DecisionEvidencePack pack)
    {
        container.BorderBottom(1).BorderColor("#0F766E").PaddingBottom(9).Row(row =>
        {
            row.RelativeItem().Column(column =>
            {
                column.Item().Text("DECISION EVIDENCE PACK").FontSize(16).Bold().FontColor("#102A43");
                column.Item().PaddingTop(2).Text("Bộ hồ sơ chứng minh quyết định tín dụng").FontSize(9).FontColor("#0F766E");
            });
            row.ConstantItem(150).AlignRight().Column(column =>
            {
                column.Item().Text(pack.MaHoSoHienThi).Bold().FontColor("#0F766E");
                column.Item().Text($"Lập ngày {pack.NgayTaoBaoCao:dd/MM/yyyy HH:mm}").FontSize(8).FontColor("#64748B");
            });
        });
    }

    private static void Section(ColumnDescriptor column, string title, Action<ColumnDescriptor> content)
    {
        column.Item().Element(container =>
        {
            container.Border(0.7f).BorderColor("#CBD5E1").Background("#FFFFFF").Padding(9).Column(section =>
            {
                section.Item().Text(title).FontSize(10).Bold().FontColor("#102A43");
                section.Item().PaddingTop(7);
                content(section);
            });
        });
    }

    private static Action<ColumnDescriptor> Summary(DecisionEvidencePack p) => column =>
    {
        Table(column, new[]
        {
            ("Khách hàng", p.TenKhachHang), ("Sản phẩm", p.TenSanPham),
            ("Số tiền đề nghị", Money(p.SoTienDeNghi)), ("Kỳ hạn", $"{p.KyHanThang} tháng"),
            ("Mục đích", p.MucDich), ("Trạng thái", p.TrangThai),
            ("Cán bộ tạo", p.TenCanBo), ("Ngày tạo", p.NgayTao.ToString("dd/MM/yyyy HH:mm")),
            ("Ngày nộp", p.NgayNop?.ToString("dd/MM/yyyy HH:mm") ?? "Chưa nộp")
        });
    };

    private static Action<ColumnDescriptor> Customer(EvidenceCustomer c) => column =>
    {
        Table(column, new[]
        {
            ("Họ tên", c.HoTen), ("Số giấy tờ", Empty(c.SoGiayTo)), ("Loại khách hàng", c.LoaiKhachHang),
            ("Mức độ rủi ro", c.MucDoRuiRo), ("Ngày sinh", c.NgaySinh?.ToString("dd/MM/yyyy") ?? "—"),
            ("Điện thoại", Empty(c.SoDienThoai)), ("Email", Empty(c.Email)), ("Nghề nghiệp", Empty(c.NgheNghiep)),
            ("Địa chỉ", Empty(c.DiaChi))
        });
    };

    private static Action<ColumnDescriptor> Appraisal(EvidenceAppraisal a) => column =>
    {
        if (!a.DaThamDinh) { EmptyState(column, "Chưa có kết quả thẩm định được lưu."); return; }
        Table(column, new[]
        {
            ("Điểm rủi ro", a.DiemRuiRo?.ToString("0.##") ?? "—"), ("DTI", a.TyLeNoThuNhap.HasValue ? $"{a.TyLeNoThuNhap:P1}" : "—"),
            ("Thu nhập xác minh", Money(a.ThuNhapXacMinh)), ("Chi phí/tháng", Money(a.ChiPhiHangThang)),
            ("Khuyến nghị", Empty(a.KhuyenNgh)), ("Thẩm định viên", Empty(a.TenThamDinhVien)),
            ("Ngày thẩm định", a.NgayThamDinh?.ToString("dd/MM/yyyy HH:mm") ?? "—"), ("Ghi chú", Empty(a.GhiChu))
        });
    };

    private static Action<ColumnDescriptor> Collateral(DecisionEvidencePack p) => column =>
    {
        if (p.TaiSanBaoDam.Count == 0) { EmptyState(column, "Hồ sơ chưa có tài sản bảo đảm."); return; }
        foreach (var item in p.TaiSanBaoDam)
        {
            column.Item().PaddingBottom(5).BorderBottom(0.5f).BorderColor("#E2E8F0").Column(c =>
            {
                c.Item().Text(item.LoaiTaiSan).Bold();
                c.Item().PaddingTop(3).Text($"Giá trị: {Money(item.GiaTriUocTinh)}  •  LTV ghi nhận: {item.TyLeVayGiaTriTS:P1}  •  Pháp lý: {Empty(item.TinhTrangPhapLy)}");
                c.Item().Text($"Định giá: {item.NgayDinhGia?.ToString("dd/MM/yyyy") ?? "—"}  •  Bảo hiểm đến: {item.NgayHetHanBaoHiem?.ToString("dd/MM/yyyy") ?? "Không có dữ liệu"}").FontSize(8).FontColor("#64748B");
            });
        }
    };

    private static Action<ColumnDescriptor> Approval(EvidenceApproval a) => column =>
    {
        if (!a.CoQuyetDinh) { EmptyState(column, "Chưa có quyết định phê duyệt được lưu."); return; }
        Table(column, new[]
        {
            ("Quyết định", Empty(a.QuyetDinh)), ("Số tiền được duyệt", Money(a.SoTienDuocDuyet)),
            ("Lãi suất", a.LaiSuatDuocDuyet.HasValue ? $"{a.LaiSuatDuocDuyet:P2}" : "—"),
            ("Cấp phê duyệt", a.CapPheDuyet?.ToString() ?? "—"), ("Người phê duyệt", Empty(a.TenPheDuyet)),
            ("Ngày phê duyệt", a.NgayPheDuyet?.ToString("dd/MM/yyyy HH:mm") ?? "—"),
            ("Điều kiện", Empty(a.DieuKienPheDuyet)), ("Lý do từ chối", Empty(a.LyDoTuChoi))
        });
    };

    private static Action<ColumnDescriptor> Contract(EvidenceContract c) => column =>
    {
        if (!c.CoHopDong) { EmptyState(column, "Chưa có hợp đồng hoặc lịch trả nợ."); return; }
        Table(column, new[]
        {
            ("Số hợp đồng", Empty(c.SoHopDong)), ("Trạng thái", Empty(c.TrangThai)), ("Tiền gốc", Money(c.TienGoc)),
            ("Lãi suất", $"{c.LaiSuat:P2}"), ("Ngày giải ngân", c.NgayGiaiNgan?.ToString("dd/MM/yyyy") ?? "—"),
            ("Ngày đáo hạn", c.NgayDaoHan?.ToString("dd/MM/yyyy") ?? "—"), ("Tổng phải trả", Money(c.TongPhaiTra)),
            ("Kỳ trả nợ", c.SoKyTraNo.ToString()), ("Đã thanh toán", c.SoKyDaThanhToan.ToString()),
            ("Quá hạn", c.SoKyQuaHan.ToString()), ("Tổng đã thanh toán", Money(c.TongDaThanhToan))
        });
    };

    private static Action<ColumnDescriptor> Documents(DecisionEvidencePack p) => column =>
    {
        if (p.TaiLieu.Count == 0) { EmptyState(column, "Chưa có tài liệu liên quan."); return; }
        foreach (var d in p.TaiLieu)
            column.Item().PaddingBottom(3).Text($"{d.LoaiTaiLieu}  •  {d.TenTapTin}  •  {d.TrangThaiXacMinh}  •  phiên bản {d.PhienBan}");
    };

    private static Action<ColumnDescriptor> Audit(DecisionEvidencePack p) => column =>
    {
        if (p.NhatKy.Count == 0) { EmptyState(column, "Chưa có nhật ký gắn với hồ sơ này."); return; }
        foreach (var entry in p.NhatKy)
            column.Item().PaddingBottom(4).Row(row =>
            {
                row.ConstantItem(90).Text(entry.NgayTao.ToString("dd/MM/yyyy HH:mm")).FontSize(8).FontColor("#64748B");
                row.RelativeItem().Text(text =>
                {
                    text.Span($"{entry.HanhDong}  ").Bold().FontColor("#0F766E");
                    text.Span($"{entry.TenNguoiDung}  •  {entry.GiaTriMoi ?? "Không có chi tiết"}");
                });
            });
    };

    private static Action<ColumnDescriptor> Advisor(EvidenceAdvisorSummary a) => column =>
    {
        if (!a.CoKetQua) { EmptyState(column, "Chưa có kết quả trợ lý quyết định."); return; }
        Table(column, new[]
        {
            ("Khuyến nghị tham khảo", a.KhangKhuyenDinh), ("Độ tin cậy", $"{a.DiemTinDong}%"),
            ("Kiểm tra đạt", a.SoKiemTraDat.ToString()), ("Cảnh báo", a.SoKiemTraCanhBao.ToString()),
            ("Vi phạm", a.SoKiemTraViPham.ToString()), ("Tóm tắt", a.TomTat)
        });
        column.Item().PaddingTop(5).Text("Kết quả này là phép tính hỗ trợ tại thời điểm lập báo cáo, không thay thế quyết định của người phê duyệt.").FontSize(8).Italic().FontColor("#64748B");
    };

    private static void Table(ColumnDescriptor column, IEnumerable<(string Label, string Value)> rows)
    {
        column.Item().Table(table =>
        {
            table.ColumnsDefinition(columns => { columns.ConstantColumn(125); columns.RelativeColumn(); });
            foreach (var (label, value) in rows)
            {
                table.Cell().Element(LabelCell).Text(label);
                table.Cell().Element(ValueCell).Text(value);
            }
        });
    }

    private static void EmptyState(ColumnDescriptor column, string text) =>
        column.Item().Background("#F8FAFC").Padding(7).Text(text).Italic().FontColor("#64748B");

    private static IContainer LabelCell(IContainer c) => c.Background("#F8FAFC").BorderBottom(0.4f).BorderColor("#E2E8F0").Padding(4);
    private static IContainer ValueCell(IContainer c) => c.BorderBottom(0.4f).BorderColor("#E2E8F0").Padding(4);
    private static string Empty(string? value) => string.IsNullOrWhiteSpace(value) ? "—" : value;
    private static string Money(decimal? value) => value.HasValue ? $"{value.Value:N0} đ" : "—";
};
