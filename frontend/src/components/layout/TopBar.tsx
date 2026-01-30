import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/store/authContext'
import { NotificationDropdown } from './NotificationDropdown'
import { Menu, LogOut } from 'lucide-react'

interface TopBarProps {
  onMenuClick: () => void
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const navigate = useNavigate()
  const { state, logout } = useAuth()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-10 bg-white border-b border-secondary-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 text-secondary-500 hover:bg-secondary-50 rounded transition-colors"
          >
            <Menu size={20} />
          </button>
          <div className="hidden lg:block">
            <h2 className="text-xs font-bold text-secondary-400 uppercase tracking-widest flex items-center space-x-2">
              <span>Syllabus Management & Digitization System</span>
            </h2>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <NotificationDropdown />
          <div className="h-4 w-[1px] bg-secondary-200 hidden sm:block" />
          <div className="flex items-center space-x-4">
            <div className="hidden sm:block text-right">
              <div className="text-sm font-bold text-primary-900 leading-none">{state.user?.full_name}</div>
              <div className="text-[10px] text-secondary-400 font-bold uppercase mt-1">Authorized Access</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-secondary-400 hover:text-danger-600 hover:bg-danger-50 rounded transition-all"
              title="End session"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
