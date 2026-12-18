import { ButtonHTMLAttributes, forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center rounded-control font-semibold tracking-[-0.01em] transition-[color,background-color,border-color,box-shadow,transform] duration-150 motion-transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100';

    const variants = {
      primary: 'bg-jade-600 text-white hover:bg-jade-700 active:bg-jade-800',
      secondary: 'bg-navy-800 text-white hover:bg-navy-900 active:bg-ink',
      danger: 'bg-[#b42318] text-white hover:bg-[#8f1d14] active:bg-[#70140d]',
      outline: 'border border-[#d3dde6] bg-white text-navy-800 hover:border-jade-500 hover:text-jade-700',
      ghost: 'text-navy-800 hover:bg-navy-50',
    };

    const sizes = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-10 px-4 text-sm',
      lg: 'h-12 px-6 text-base',
    };

    return (
      <button
        ref={ref}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : leftIcon ? (
          <span className="mr-2">{leftIcon}</span>
        ) : null}
        {children}
        {rightIcon && !loading && <span className="ml-2">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
