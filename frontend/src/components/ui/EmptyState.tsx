import { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="card p-10 text-center">
      {icon && (
        <div className="mx-auto h-12 w-12 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      <p className="text-lg font-semibold text-gray-900">{title}</p>
      {description && <p className="text-sm text-gray-600 mt-1">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

