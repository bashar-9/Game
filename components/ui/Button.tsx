import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes, forwardRef } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'amber' | 'outline';
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'pixel-btn px-6 py-3 font-pixel text-xs md:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2',
          variant === 'primary' && 'bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] hover:bg-[#33ffdf]',
          variant === 'danger' && 'bg-[#ff2a6d] border-[#ff2a6d] text-white hover:bg-[#ff4d86]',
          variant === 'amber' && 'bg-[#ffb703] border-[#ffb703] text-[#0b0e14] hover:bg-[#ffc933]',
          variant === 'outline' && 'bg-[#0f141e] border-[#00f5d4] text-[#00f5d4] hover:bg-[#121722]',
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
export { Button };
