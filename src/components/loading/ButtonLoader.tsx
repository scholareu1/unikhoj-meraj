import React from 'react';

interface ButtonLoaderProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  loadingText?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'dark' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const ButtonLoader: React.FC<ButtonLoaderProps> = ({
  isLoading = false,
  loadingText,
  icon,
  children,
  variant = 'primary',
  size = 'md',
  disabled,
  className = '',
  ...props
}) => {
  const baseClasses = 'relative inline-flex items-center justify-center font-bold transition-all focus:outline-hidden disabled:opacity-60 disabled:cursor-not-allowed select-none active:scale-[0.98]';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5',
    md: 'text-xs sm:text-sm px-4 py-2.5 rounded-xl gap-2',
    lg: 'text-sm sm:text-base px-6 py-3 rounded-2xl gap-2.5'
  };

  const variantClasses = {
    primary: 'bg-[#F97316] hover:bg-[#EA580C] text-white shadow-xs shadow-orange-500/20 disabled:hover:bg-[#F97316]',
    secondary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs disabled:hover:bg-blue-600',
    outline: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 disabled:hover:bg-white',
    dark: 'bg-[#0B2545] hover:bg-[#1E3A8A] text-white disabled:hover:bg-[#0B2545]',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white disabled:hover:bg-rose-600'
  };

  return (
    <button
      {...props}
      disabled={isLoading || disabled}
      aria-busy={isLoading}
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {isLoading ? (
        <>
          <svg
            className="animate-spin -ml-1 mr-1.5 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span>{loadingText || children}</span>
        </>
      ) : (
        <>
          {icon && <span className="shrink-0">{icon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
};
