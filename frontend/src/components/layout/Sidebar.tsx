import { NavLink } from 'react-router-dom'
import { useAuth } from '../../app/store/authContext'
import { UserRole } from '../../types'
import {
  LayoutDashboard,
  BookOpen,
  Bell,
  Users,
  Search,
  BookMarked,
  ChevronLeft
} from 'lucide-react'

interface SidebarProps {
  open: boolean
  onToggle: () => void
}

interface MenuItem {
  label: string
  path: string
  icon: any
  roles: UserRole[]
}

const menuItems: MenuItem[] = [
  {
    label: 'Dashboard',
    path: '/app/dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT'],
  },
  {
    label: 'Syllabi',
    path: '/app/syllabi',
    icon: BookOpen,
    roles: ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT'],
  },
  {
    label: 'Notifications',
    path: '/app/notifications',
    icon: Bell,
    roles: ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT'],
  },
  {
    label: 'User Management',
    path: '/app/admin/users',
    icon: Users,
    roles: ['ADMIN'],
  },
  {
    label: 'Public Search',
    path: '/public/search',
    icon: Search,
    roles: ['STUDENT'],
  },
]

export function Sidebar({ open, onToggle }: SidebarProps) {
  const { state } = useAuth()
  const userRole = state.roles[0] as UserRole | undefined

  const filteredItems = menuItems.filter(item =>
    userRole && item.roles.includes(userRole)
  )

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={onToggle} />
      )}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-30
          bg-primary-900 text-white
          transform transition-all duration-200 ease-in-out
          ${open ? 'w-64 translate-x-0' : 'w-20 -translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-primary-800 flex items-center justify-between">
            <div className={`flex items-center space-x-3 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0 lg:hidden'}`}>
              <div className="text-accent-500">
                <BookMarked size={24} />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-white leading-none">SMD System</h1>
                <p className="text-[10px] uppercase tracking-widest text-primary-400 font-bold mt-1">University Portal</p>
              </div>
            </div>
            {!open && (
              <div className="mx-auto text-accent-500 lg:block hidden">
                <BookMarked size={24} />
              </div>
            )}
            <button
              onClick={onToggle}
              className="p-1 hover:bg-primary-800 rounded text-primary-400 lg:hidden"
            >
              <ChevronLeft size={20} />
            </button>
          </div>

          <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
            {filteredItems.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'nav-item-active' : 'nav-item-inactive'
                  } ${!open ? 'justify-center px-0' : ''}`
                }
                title={!open ? item.label : ''}
              >
                <item.icon size={open ? 18 : 20} className={open ? '' : 'mx-auto'} />
                {open && <span className="font-medium text-sm">{item.label}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-primary-800 bg-primary-950/30">
            <div className={`flex items-center transition-all ${open ? 'space-x-3' : 'justify-center'}`}>
              <div className="w-8 h-8 rounded bg-primary-700 flex items-center justify-center text-white font-bold shrink-0 text-xs">
                {state.user?.full_name?.charAt(0) || 'U'}
              </div>
              {open && (
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate text-xs">{state.user?.full_name}</div>
                  <div className="text-[10px] uppercase tracking-widest text-primary-400 font-bold">{userRole}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
