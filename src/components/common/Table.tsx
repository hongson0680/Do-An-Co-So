import { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

interface Column<T> {
  key: keyof T | string;
  title: string;
  render?: (record: T) => ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  emptyText?: string;
  emptyDescription?: string;
  onRowClick?: (record: T) => void;
}

function Table<T>({
  columns,
  data,
  loading = false,
  emptyText = 'Không có dữ liệu',
  emptyDescription,
  onRowClick,
}: TableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-[#eef2f7] tabular-nums">
        <thead className="bg-[#f7f9fc]">
          <tr>
            {columns.map((col, index) => (
              <th
                key={String(col.key) || index}
                className="border-b border-[#e3eaf2] px-5 py-2.5 text-left text-xs font-semibold text-slate-600"
                style={{ width: col.width, textAlign: col.align || 'left' }}
                scope="col"
              >
                {col.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#f0f4f8] bg-white">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-12">
                <div className="flex motion-safe:animate-[fade-scale-in_220ms_var(--ease-enter)] items-center justify-center gap-3 text-sm text-slate-500">
                  <div className="h-5 w-5 rounded-full border-2 border-jade-500 border-t-transparent animate-spin" />
                  <span>Đang tải dữ liệu...</span>
                </div>
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-12">
                <div className="flex motion-safe:animate-[fade-scale-in_220ms_var(--ease-enter)] flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <Inbox size={20} />
                  </div>
                  <p className="text-sm font-medium text-slate-700">{emptyText}</p>
                  {emptyDescription && (
                    <p className="mt-1 max-w-xs text-xs text-slate-400">{emptyDescription}</p>
                  )}
                </div>
              </td>
            </tr>
          ) : (
            data.map((record, rowIndex) => (
              <tr
                key={rowIndex}
                onClick={() => onRowClick?.(record)}
                className={
                  onRowClick
                    ? 'group cursor-pointer transition-[background-color,box-shadow] duration-150 motion-transition hover:bg-[#f4f8fa] focus-within:bg-[#f4f8fa]'
                    : 'transition-[background-color,box-shadow] duration-150 motion-transition hover:bg-[#fafcfd]'
                }
              >
                {columns.map((col, colIndex) => (
                  <td
                    key={String(col.key) || colIndex}
                    className="px-5 py-3 text-sm text-slate-700"
                    style={{ textAlign: col.align || 'left' }}
                  >
                    {col.render
                      ? col.render(record)
                      : String((record as Record<string, unknown>)[col.key as string] ?? '—')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export const Pagination = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) => {
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#eef2f7] px-4 py-3 sm:flex-row">
      <div className="text-[13px] text-slate-500">
        {totalItems === 0
          ? 'Không có bản ghi'
          : `Hiển thị ${startItem}–${endItem} trong số ${totalItems}`}
      </div>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Số dòng mỗi trang"
            className="rounded-md border border-[#c3cfd9] bg-white px-2 py-1.5 text-[13px] text-slate-700 transition-[border-color,box-shadow] duration-150 motion-transition focus-visible:outline-2 focus-visible:outline-jade-500"
          >
            <option value={10}>10 / trang</option>
            <option value={20}>20 / trang</option>
            <option value={50}>50 / trang</option>
          </select>
        )}
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Trang trước"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-[#e3eaf2] text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[64px] text-center text-[13px] text-slate-600">
          {currentPage} / {Math.max(totalPages, 1)}
        </span>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Trang sau"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-[#e3eaf2] text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default Table;
