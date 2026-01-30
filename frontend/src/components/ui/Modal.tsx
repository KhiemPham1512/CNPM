import { ReactNode, useEffect } from 'react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}

export function Modal({ isOpen, onClose, title, children, footer }: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-primary-950/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative bg-white rounded shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col z-50 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-secondary-200 bg-secondary-50/50">
          <h2 className="text-lg font-bold text-primary-900 tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 text-secondary-400 hover:text-secondary-600 transition-colors"
          >
            <span className="text-2xl leading-none">&times;</span>
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1 text-secondary-700">{children}</div>
        {footer && (
          <div className="flex items-center justify-end space-x-3 px-6 py-4 border-t border-secondary-200 bg-secondary-50/30">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
