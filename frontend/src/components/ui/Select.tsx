import { SelectHTMLAttributes, forwardRef } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: { value: string | number; label: string }[]
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className = '', ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-bold text-secondary-500 uppercase tracking-wider mb-2">
            {label}
          </label>
        )}
        <select
          ref={ref}
          className={`
            w-full px-3 py-2 bg-white border border-secondary-300 rounded
            text-secondary-900 text-sm
            focus:outline-none focus:ring-2 focus:ring-primary-500/10 focus:border-primary-500
            disabled:opacity-50 disabled:cursor-not-allowed transition-all
            ${error ? 'border-danger-600' : ''}
            ${className}
          `}
          {...props}
        >
          {options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && (
          <p className="mt-1 text-xs font-semibold text-danger-600">{error}</p>
        )}
      </div>
    )
  }
)

Select.displayName = 'Select'
