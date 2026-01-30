import { InputHTMLAttributes, TextareaHTMLAttributes, forwardRef } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  multiline?: boolean
  rows?: number
}

export const Input = forwardRef<HTMLInputElement | HTMLTextAreaElement, InputProps>(
  ({ label, error, className = '', multiline, rows = 3, ...props }, ref) => {
    const baseClasses = `
      w-full px-3 py-2 bg-white border border-secondary-300 rounded
      text-secondary-900 text-sm placeholder-secondary-400
      focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500
      disabled:opacity-50 disabled:cursor-not-allowed transition-all
      ${error ? 'border-danger-600' : ''}
      ${className}
    `

    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-bold text-secondary-500 uppercase tracking-wider mb-2">
            {label}
          </label>
        )}
        {multiline ? (
          <textarea
            ref={ref as React.Ref<HTMLTextAreaElement>}
            className={baseClasses}
            rows={rows}
            {...(props as TextareaHTMLAttributes<HTMLTextAreaElement>)}
          />
        ) : (
          <input
            ref={ref as React.Ref<HTMLInputElement>}
            className={baseClasses}
            {...props}
          />
        )}
        {error && (
          <p className="mt-1 text-xs font-medium text-danger-600 tracking-tight">{error}</p>
        )}
      </div>
    )
  }
)

Input.displayName = 'Input'
