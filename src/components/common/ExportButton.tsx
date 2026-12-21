import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { FileSpreadsheet, FileText, Download, Loader2 } from 'lucide-react';
import { ExportFormat } from '../../api/export.api';
import { PERM } from '../../utils/permissions';
import { usePermission } from '../../hooks/usePermission';

interface ExportButtonProps {
  /** Hàm export từ exportApi */
  onExport: (format: ExportFormat) => Promise<void>;
  /** Tên hiển thị (vd: "Danh sách khách hàng") */
  label?: string;
  /** Variant đơn giản: 1 button duy nhất, mặc định excel */
  size?: 'sm' | 'md';
  /** Custom class */
  className?: string;
}

/**
 * Nút xuất Excel/PDF dùng chung. Dropdown được render qua portal
 * vào document.body nên không bao giờ bị che bởi panel/bảng.
 */
const ExportButton = ({ onExport, label = 'Xuất', size = 'md', className = '' }: ExportButtonProps) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<ExportFormat | null>(null);
  const [menuRect, setMenuRect] = useState({ top: 0, left: 0, width: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { can } = usePermission();

  // Chỉ người có quyền EXPORT_DATA (mọi vai trừ CREDIT_OFFICER) thấy nút
  if (!can(PERM.EXPORT_DATA)) return null;

  const measure = () => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    setMenuRect({
      top: rect.bottom + 4,
      left: Math.max(8, rect.right - 176),
      width: 176,
    });
  };

  useLayoutEffect(() => {
    if (open) measure();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onMousedown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMousedown);
    document.addEventListener('keydown', onKeydown);
    return () => {
      document.removeEventListener('mousedown', onMousedown);
      document.removeEventListener('keydown', onKeydown);
    };
  }, [open]);

  const handleExport = async (format: ExportFormat) => {
    setLoading(format);
    setOpen(false);
    try {
      await onExport(format);
    } catch (err) {
      console.error('Export failed:', err);
      alert('Xuất file thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(null);
    }
  };

  const menu = open && !loading && createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{ position: 'fixed', top: menuRect.top, left: menuRect.left, width: menuRect.width, zIndex: 9999 }}
      className="qltd-export-menu overflow-hidden rounded-md border border-[#dfe6ee] bg-white py-1 shadow-menu motion-safe:animate-[menu-in_160ms_var(--ease-enter)]"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => handleExport('excel')}
        className="qltd-export-menu-item flex h-10 w-full items-center gap-2.5 px-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 focus-visible:bg-slate-50"
      >
        <FileSpreadsheet size={16} className="text-jade-600" />
        Xuất Excel
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => handleExport('pdf')}
        className="qltd-export-menu-item flex h-10 w-full items-center gap-2.5 px-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 focus-visible:bg-slate-50"
      >
        <FileText size={16} className="text-[#b42318]" />
        Xuất PDF
      </button>
    </div>,
    document.body
  );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen(!open)}
        disabled={loading !== null}
        className={`qltd-export-trigger inline-flex h-10 items-center gap-2 rounded-md border border-[#c3cfd9] bg-white px-3.5 text-[13px] font-medium text-slate-700 transition-colors hover:border-jade-500 hover:text-jade-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-600 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        title={`Xuất ${label}`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {loading ? (
          <Loader2 size={size === 'sm' ? 14 : 16} className="animate-spin" />
        ) : (
          <Download size={size === 'sm' ? 14 : 16} />
        )}
        {loading ? `Đang xuất ${loading.toUpperCase()}...` : `Xuất ${label}`}
      </button>
      {menu}
    </>
  );
};

export default ExportButton;
