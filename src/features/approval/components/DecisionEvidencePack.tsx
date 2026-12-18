import { useEffect, useState } from 'react';
import { AlertTriangle, Download, FileCheck2, FileText, History, ShieldCheck } from 'lucide-react';
import type { DecisionEvidencePackData } from '../../../api/export.api';
import { exportApi } from '../../../api/export.api';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatters';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';

interface Props {
  open: boolean;
  hoSoId: number | null;
  onClose: () => void;
}

const Empty = ({ children }: { children: string }) => <p className="rounded-control border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-500">{children}</p>;
const Field = ({ label, value }: { label: string; value?: React.ReactNode }) => <div className="min-w-0"><p className="text-xs text-slate-500">{label}</p><div className="mt-1 break-words text-sm font-medium text-slate-900">{value || '—'}</div></div>;

const DecisionEvidencePack = ({ open, hoSoId, onClose }: Props) => {
  const [pack, setPack] = useState<DecisionEvidencePackData | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !hoSoId) return;
    let active = true;
    setLoading(true);
    setError('');
    setPack(null);
    exportApi.getDecisionEvidencePack(hoSoId)
      .then(({ data }) => { if (active) setPack(data); })
      .catch((err: unknown) => {
        const e = err as { response?: { data?: { message?: string } }; message?: string };
        if (active) setError(e.response?.data?.message || e.message || 'Không thể tải bộ hồ sơ quyết định.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, hoSoId]);

  const download = async () => {
    if (!hoSoId) return;
    setDownloading(true);
    setError('');
    try { await exportApi.downloadDecisionEvidencePack(hoSoId); }
    catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      setError(e.response?.data?.message || e.message || 'Không thể tải PDF. Vui lòng thử lại.');
    } finally { setDownloading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Bộ hồ sơ chứng minh quyết định" size="xl" footer={(
      <><Button variant="outline" onClick={onClose}>Đóng</Button><Button onClick={() => void download()} loading={downloading} disabled={!pack || loading} leftIcon={<Download size={15} />}>Tải PDF</Button></>
    )}>
      {loading && <div className="space-y-3" aria-busy="true" aria-label="Đang tải bộ hồ sơ"><div className="h-24 animate-pulse rounded-panel bg-slate-100"/><div className="h-40 animate-pulse rounded-panel bg-slate-100"/><div className="h-40 animate-pulse rounded-panel bg-slate-100"/></div>}
      {error && <div role="alert" className="mb-4 rounded-panel border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {!loading && pack && <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-panel border border-navy-200 bg-navy-50 p-4">
          <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white text-navy-700"><FileCheck2 size={20}/></span><div><p className="text-sm font-semibold text-navy-950">Chỉ đọc · dữ liệu trích xuất từ hệ thống</p><p className="mt-1 text-xs leading-5 text-navy-800">Lập {formatDateTime(pack.ngayTaoBaoCao)} · Không làm thay đổi hồ sơ, phê duyệt hay nhật ký.</p></div></div>
          <span className="rounded border border-navy-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-navy-800">{pack.maHoSoHienThi}</span>
        </div>

        <section className="rounded-panel border border-slate-200 p-4"><div className="flex items-center gap-2"><FileText size={16} className="text-jade-700"/><h3 className="text-sm font-semibold text-slate-950">Tóm tắt hồ sơ</h3></div><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Khách hàng" value={pack.tenKhachHang}/><Field label="Sản phẩm vay" value={pack.tenSanPham}/><Field label="Số tiền đề nghị" value={formatCurrency(pack.soTienDeNghi)}/><Field label="Kỳ hạn" value={`${pack.kyHanThang} tháng`}/><Field label="Mục đích" value={pack.mucDich}/><Field label="Trạng thái" value={pack.trangThai}/><Field label="Cán bộ tạo" value={pack.tenCanBo}/><Field label="Ngày tạo" value={formatDateTime(pack.ngayTao)}/><Field label="Ngày nộp" value={pack.ngayNop ? formatDateTime(pack.ngayNop) : 'Chưa nộp'}/></div></section>

        <section className="rounded-panel border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-950">Thông tin khách hàng</h3><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Họ tên" value={pack.khachHang.hoTen}/><Field label="Số giấy tờ (đã ẩn)" value={pack.khachHang.soGiayTo}/><Field label="Loại khách hàng" value={pack.khachHang.loaiKhachHang}/><Field label="Mức độ rủi ro" value={pack.khachHang.mucDoRuiRo}/><Field label="Điện thoại (đã ẩn)" value={pack.khachHang.soDienThoai}/><Field label="Email (đã ẩn)" value={pack.khachHang.email}/><Field label="Ngày sinh" value={pack.khachHang.ngaySinh ? formatDate(pack.khachHang.ngaySinh) : '—'}/><Field label="Nghề nghiệp" value={pack.khachHang.ngheNghiep}/><Field label="Địa chỉ" value={pack.khachHang.diaChi}/></div></section>

        <section className="rounded-panel border border-slate-200 p-4"><div className="flex items-center gap-2"><ShieldCheck size={16} className="text-amber-700"/><h3 className="text-sm font-semibold text-slate-950">Căn cứ thẩm định</h3></div>{!pack.thamDinh.daThamDinh ? <div className="mt-3"><Empty>Chưa có kết quả thẩm định được lưu.</Empty></div> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Điểm rủi ro" value={pack.thamDinh.diemRuiRo ?? '—'}/><Field label="DTI" value={pack.thamDinh.tyLeNoThuNhap == null ? '—' : `${(pack.thamDinh.tyLeNoThuNhap * 100).toFixed(1)}%`}/><Field label="Thu nhập xác minh" value={pack.thamDinh.thuNhapXacMinh == null ? '—' : formatCurrency(pack.thamDinh.thuNhapXacMinh)}/><Field label="Chi phí/tháng" value={pack.thamDinh.chiPhiHangThang == null ? '—' : formatCurrency(pack.thamDinh.chiPhiHangThang)}/><Field label="Khuyến nghị" value={pack.thamDinh.khuyenNgh}/><Field label="Thẩm định viên" value={pack.thamDinh.tenThamDinhVien}/><Field label="Ngày thẩm định" value={pack.thamDinh.ngayThamDinh ? formatDateTime(pack.thamDinh.ngayThamDinh) : '—'}/><div className="sm:col-span-2"><Field label="Ghi chú" value={pack.thamDinh.ghiChu}/></div></div>}</section>

        <section className="rounded-panel border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-950">Tài sản bảo đảm</h3>{pack.taiSanBaoDam.length === 0 ? <div className="mt-3"><Empty>Hồ sơ chưa có tài sản bảo đảm.</Empty></div> : <div className="mt-3 space-y-3">{pack.taiSanBaoDam.map((asset, index) => <article key={`${asset.loaiTaiSan}-${index}`} className="rounded-control border border-slate-200 bg-slate-50 p-3"><p className="text-sm font-semibold text-slate-900">{asset.loaiTaiSan}</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Field label="Giá trị ước tính" value={formatCurrency(asset.giaTriUocTinh)}/><Field label="LTV ghi nhận" value={`${(asset.tyLeVayGiaTriTS * 100).toFixed(1)}%`}/><Field label="Tình trạng pháp lý" value={asset.tinhTrangPhapLy}/><Field label="Số giấy chứng nhận (đã ẩn)" value={asset.soGiayChungNhan}/><Field label="Đơn vị định giá" value={asset.donViDinhGia}/><Field label="Ngày định giá" value={asset.ngayDinhGia ? formatDate(asset.ngayDinhGia) : '—'}/><Field label="Bảo hiểm đến" value={asset.ngayHetHanBaoHiem ? formatDate(asset.ngayHetHanBaoHiem) : 'Không có dữ liệu'}/></div></article>)}</div>}</section>

        <section className="rounded-panel border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-950">Quyết định của người phê duyệt</h3>{!pack.phieuDuyet.coQuyetDinh ? <div className="mt-3"><Empty>Chưa có quyết định phê duyệt được lưu.</Empty></div> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Quyết định" value={pack.phieuDuyet.quyetDinh}/><Field label="Số tiền được duyệt" value={pack.phieuDuyet.soTienDuocDuyet == null ? '—' : formatCurrency(pack.phieuDuyet.soTienDuocDuyet)}/><Field label="Lãi suất" value={pack.phieuDuyet.laiSuatDuocDuyet == null ? '—' : `${(pack.phieuDuyet.laiSuatDuocDuyet * 100).toFixed(2)}%/năm`}/><Field label="Cấp phê duyệt" value={pack.phieuDuyet.capPheDuyet ?? '—'}/><Field label="Người phê duyệt" value={pack.phieuDuyet.tenPheDuyet}/><Field label="Ngày quyết định" value={pack.phieuDuyet.ngayPheDuyet ? formatDateTime(pack.phieuDuyet.ngayPheDuyet) : '—'}/><div className="sm:col-span-2"><Field label="Điều kiện" value={pack.phieuDuyet.dieuKienPheDuyet}/></div><div className="sm:col-span-2"><Field label="Lý do từ chối" value={pack.phieuDuyet.lyDoTuChoi}/></div></div>}</section>

        <section className="rounded-panel border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-950">Hợp đồng và thực hiện</h3>{!pack.hopDong.coHopDong ? <div className="mt-3"><Empty>Chưa có hợp đồng hoặc lịch trả nợ.</Empty></div> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Số hợp đồng" value={pack.hopDong.soHopDong}/><Field label="Trạng thái" value={pack.hopDong.trangThai}/><Field label="Tiền gốc" value={formatCurrency(pack.hopDong.tienGoc)}/><Field label="Lãi suất" value={`${(pack.hopDong.laiSuat * 100).toFixed(2)}%/năm`}/><Field label="Ngày giải ngân" value={pack.hopDong.ngayGiaiNgan ? formatDate(pack.hopDong.ngayGiaiNgan) : '—'}/><Field label="Ngày đáo hạn" value={pack.hopDong.ngayDaoHan ? formatDate(pack.hopDong.ngayDaoHan) : '—'}/><Field label="Tổng phải trả" value={pack.hopDong.tongPhaiTra == null ? '—' : formatCurrency(pack.hopDong.tongPhaiTra)}/><Field label="Kỳ trả nợ" value={pack.hopDong.soKyTraNo}/><Field label="Kỳ đã thanh toán" value={pack.hopDong.soKyDaThanhToan}/><Field label="Kỳ quá hạn" value={pack.hopDong.soKyQuaHan}/><Field label="Tổng đã thanh toán" value={formatCurrency(pack.hopDong.tongDaThanhToan)}/></div>}</section>

        <section className="rounded-panel border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-950">Tài liệu liên quan</h3>{pack.taiLieu.length === 0 ? <div className="mt-3"><Empty>Chưa có tài liệu liên quan.</Empty></div> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-3 font-medium">Loại</th><th className="py-2 pr-3 font-medium">Tên tệp</th><th className="py-2 pr-3 font-medium">Trạng thái</th><th className="py-2 pr-3 font-medium">Phiên bản</th><th className="py-2 font-medium">Ngày tải</th></tr></thead><tbody>{pack.taiLieu.map((doc, i) => <tr key={`${doc.tenTapTin}-${i}`} className="border-b border-slate-100"><td className="py-2 pr-3">{doc.loaiTaiLieu}</td><td className="py-2 pr-3">{doc.tenTapTin}</td><td className="py-2 pr-3">{doc.trangThaiXacMinh}</td><td className="py-2 pr-3">{doc.phienBan}</td><td className="py-2">{formatDate(doc.ngayTao)}</td></tr>)}</tbody></table></div>}</section>

        <section className="rounded-panel border border-slate-200 p-4"><div className="flex items-center gap-2"><History size={16} className="text-navy-700"/><h3 className="text-sm font-semibold text-slate-950">Timeline kiểm soát</h3></div>{pack.nhatKy.length === 0 ? <div className="mt-3"><Empty>Chưa có nhật ký gắn với hồ sơ này.</Empty></div> : <ol className="mt-4 space-y-3 border-l border-slate-200 pl-4">{pack.nhatKy.map((entry, i) => <li key={`${entry.ngayTao}-${i}`} className="relative"><span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-jade-600 ring-1 ring-jade-200"/><p className="text-xs font-semibold text-slate-900">{entry.hanhDong} <span className="font-normal text-slate-500">· {entry.tenNguoiDung || 'Hệ thống'}</span></p><p className="mt-0.5 text-xs leading-5 text-slate-600">{entry.giaTriMoi || 'Không có chi tiết thay đổi'}</p><time className="mt-1 block text-[11px] text-slate-400">{formatDateTime(entry.ngayTao)}</time></li>)}</ol>}</section>

        <section className="rounded-panel border border-jade-200 bg-jade-50/50 p-4"><div className="flex items-center gap-2"><AlertTriangle size={16} className="text-jade-700"/><h3 className="text-sm font-semibold text-slate-950">Trợ lý quyết định · tham khảo riêng</h3></div><p className="mt-1 text-xs text-slate-600">Đây là phép tính gợi ý hiện tại, không phải quyết định đã lưu của phê duyệt viên.</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="Khuyến nghị" value={pack.troLyQuyetDinh.khangKhuyenDinh}/><Field label="Độ tin cậy" value={`${pack.troLyQuyetDinh.diemTinDong}%`}/><Field label="Kiểm tra đạt" value={pack.troLyQuyetDinh.soKiemTraDat}/><Field label="Cảnh báo / vi phạm" value={`${pack.troLyQuyetDinh.soKiemTraCanhBao} / ${pack.troLyQuyetDinh.soKiemTraViPham}`}/></div><p className="mt-3 text-sm leading-6 text-slate-700">{pack.troLyQuyetDinh.tomTat}</p></section>
        <p className="text-center text-xs text-slate-500">Dữ liệu trích xuất từ hệ thống — không phải chứng từ pháp lý.</p>
      </div>}
    </Modal>
  );
};

export default DecisionEvidencePack;
