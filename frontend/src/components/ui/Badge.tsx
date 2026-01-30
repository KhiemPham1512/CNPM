import { ReactNode } from 'react'

interface BadgeProps {
  children: ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  size?: 'sm' | 'md'
}

export function Badge({ children, variant = 'default', size = 'md' }: BadgeProps) {
  const variantStyles = {
    default: 'bg-secondary-100 text-secondary-700 border-secondary-200',
    success: 'bg-success-50 text-success-600 border-success-100',
    warning: 'bg-warning-50 text-warning-600 border-warning-100',
    danger: 'bg-danger-50 text-danger-600 border-danger-100',
    info: 'bg-accent-50 text-accent-600 border-accent-100',
  }

  const sizeStyles = {
    sm: 'px-2 py-0.5 text-[10px] tracking-widest uppercase font-bold',
    md: 'px-2.5 py-1 text-[12px] font-bold uppercase tracking-wider',
  }

  return (
    <span
      className={`
        inline-flex items-center rounded border
        ${variantStyles[variant]}
        ${sizeStyles[size]}
      `}
    >
      {children}
    </span>
  )
}
