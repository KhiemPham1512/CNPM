import { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="bg-white border border-secondary-200 border-dashed rounded-lg p-12 text-center">
      {icon && (
        <div className="mx-auto h-16 w-16 text-secondary-200 flex items-center justify-center mb-6">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-bold text-primary-900 tracking-tight">{title}</h3>
      {description && <p className="text-sm text-secondary-500 mt-2 max-w-sm mx-auto font-medium">{description}</p>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  )
}
