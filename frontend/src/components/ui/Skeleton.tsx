import { ReactNode } from 'react'

type SkeletonProps = {
  className?: string
  children?: ReactNode
}

export function Skeleton({ className = '', children }: SkeletonProps) {
  return (
    <div className={`animate-pulse ${className}`}>
      {children || <div className="h-4 bg-gray-200 rounded" />}
    </div>
  )
}

