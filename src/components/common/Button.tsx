import { ButtonHTMLAttributes, forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ children, variant = 'primary', size = 'md', loading = false, leftIcon, rightIcon, className = '', disabled, ...props }, ref) => {
  const base = 'inline-flex min-h-10 items-center justify-center rounded-control font-semibold tracking-[-0.01em] transition-[color,background-color,border-color,box-shadow,transform] duration-150 motion-transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100';
  const variants = {
    primary: 'bg-[#0F766E] text-white hover:bg-[#0B625D] active:bg-[#084C49]',
    secondary: 'bg-[#123B5D] text-white hover:bg-[#0B253A] active:bg-[#081C2B]',
    danger: 'bg-[#B42318] text-white hover:bg-[#8F1D14] active:bg-[#70140D]',
    outline: 'qltd-button-outline border border-slate-300 bg-white text-[#123B5D] hover:border-[#0F766E] hover:text-[#0F766E]',
    ghost: 'qltd-button-ghost text-[#123B5D] hover:bg-[#E8F2F2]',
  };
  const sizes = { sm: 'h-9 px-3 text-[13px]', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' };
  return <button ref={ref} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} disabled={disabled || loading} {...props}>{loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : leftIcon ? <span className="mr-2">{leftIcon}</span> : null}{children}{rightIcon && !loading && <span className="ml-2">{rightIcon}</span>}</button>;
});

Button.displayName = 'Button';
export default Button;
