import { SelectHTMLAttributes, forwardRef, useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOption[];
  placeholder?: string;
  onChange?: (value: string | number) => void;
}

const SELECT_DROPDOWN_GAP = 4;
const SELECT_DROPDOWN_MAX_HEIGHT = 240;
const SELECT_Z_INDEX = 9999;

/**
 * Custom select whose dropdown is rendered through a React portal into
 * document.body with position:fixed. This guarantees the menu is never
 * clipped or covered by sibling panels/tables, regardless of parent
 * stacking contexts or overflow.
 */
const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    { label, error, helperText, options, placeholder, className = '', id, value, onChange },
    ref
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0, openUp: false });
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');

    // Helper to check if values match (handles number vs string comparison)
    const isSelected = (optValue: string | number) => {
      if (typeof value === 'number') {
        return Number(optValue) === value;
      }
      return String(optValue) === String(value);
    };

    const selectedOption = options.find(opt => isSelected(opt.value));
    const currentValue = value ?? '';

    const measure = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const openUp = rect.bottom + SELECT_DROPDOWN_GAP + SELECT_DROPDOWN_MAX_HEIGHT > window.innerHeight
        && rect.top > SELECT_DROPDOWN_MAX_HEIGHT + SELECT_DROPDOWN_GAP;
      setMenuPos({
        top: openUp ? rect.top - SELECT_DROPDOWN_GAP : rect.bottom + SELECT_DROPDOWN_GAP,
        left: rect.left,
        width: rect.width,
        openUp,
      });
    };

    // Position the portal menu when opened.
    useLayoutEffect(() => {
      if (isOpen) measure();
    }, [isOpen]);

    // Follow the button on scroll/resize while open; close on outside click,
    // Escape, and window blur.
    useEffect(() => {
      if (!isOpen) return;

      const onReflow = () => measure();
      const onMousedown = (event: MouseEvent) => {
        const target = event.target as Node;
        if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
        setIsOpen(false);
      };
      const onKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setIsOpen(false);
      };
      const onBlur = () => setIsOpen(false);

      window.addEventListener('scroll', onReflow, true);
      window.addEventListener('resize', onReflow);
      document.addEventListener('mousedown', onMousedown);
      document.addEventListener('keydown', onKeydown);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('scroll', onReflow, true);
        window.removeEventListener('resize', onReflow);
        document.removeEventListener('mousedown', onMousedown);
        document.removeEventListener('keydown', onKeydown);
        window.removeEventListener('blur', onBlur);
      };
    }, [isOpen]);

    const handleSelect = (option: SelectOption) => {
      onChange?.(option.value);
      setIsOpen(false);
    };

    const menu = isOpen && createPortal(
      <div
        ref={menuRef}
        role="listbox"
        style={{
          position: 'fixed',
          top: menuPos.openUp ? undefined : menuPos.top,
          bottom: menuPos.openUp ? window.innerHeight - menuPos.top + SELECT_DROPDOWN_GAP : undefined,
          left: menuPos.left,
          width: menuPos.width,
          maxHeight: SELECT_DROPDOWN_MAX_HEIGHT,
          zIndex: SELECT_Z_INDEX,
        }}
        className="overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-menu motion-safe:animate-[menu-in_160ms_var(--ease-enter)] dark:border-[#1f3949] dark:bg-[#12242f]"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => handleSelect(option)}
            aria-selected={isSelected(option.value)}
            className={`flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-sm transition-colors hover:bg-slate-50 dark:hover:bg-[#172d3a] ${isSelected(option.value) ? 'bg-jade-50 font-semibold text-jade-800 dark:bg-[#123B5D] dark:text-white' : 'text-slate-800 dark:text-slate-200'}`}
          >
            <span className="truncate">{option.label}</span>
            {isSelected(option.value) && <Check className="h-4 w-4 shrink-0 text-jade-600 dark:text-[#69c9be]" />}
          </button>
        ))}
      </div>,
      document.body
    );

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="qltd-input-label mb-1.5 block text-xs font-semibold text-slate-700"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <button
            ref={buttonRef}
            type="button"
            id={selectId}
            onClick={() => setIsOpen(!isOpen)}
            className={`qltd-control flex h-10 w-full items-center justify-between border bg-white px-3 text-left text-sm transition-[border-color,box-shadow,background-color] duration-150 motion-transition focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-jade-500 disabled:cursor-not-allowed disabled:bg-slate-100 dark:bg-[#12242f] dark:disabled:bg-[#162b37] ${isOpen ? 'border-jade-500 ring-2 ring-jade-500/15' : ''} ${error ? 'border-red-600' : 'border-[#c3cfd9] dark:border-[#1f3949]'} ${className}`}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-invalid={error ? true : undefined}
          >
            <span className={selectedOption ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>
              {selectedOption?.label || placeholder || 'Chọn...'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
        {menu}
        {error && <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">{error}</p>}
        {helperText && !error && (
          <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
        )}

        {/* Hidden native select for form submission */}
        <select
          ref={ref}
          value={currentValue}
          onChange={(e) => {
            const rawValue = e.target.value;
            const parsedValue = Number(rawValue);
            onChange?.(!Number.isNaN(parsedValue) && rawValue.trim() !== '' ? parsedValue : rawValue);
          }}
          className="hidden"
          aria-label={label}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={`${option.value}-${option.label}`} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
);

Select.displayName = 'Select';

export default Select;
