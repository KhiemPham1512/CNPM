import { useEffect, useState } from 'react'
import { useAuth } from '../../app/store/authContext'
import { userService } from '../../services/userService'
import { User } from '../../types'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { ConfirmationModal } from '../../components/ui/ConfirmationModal'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { UserPlus, Settings, Shield, UserX, AlertCircle } from 'lucide-react'

const createUserSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  full_name: z.string().min(1, 'Full name is required'),
  email: z.string().email('Invalid email address'),
  status: z.enum(['active', 'inactive']).default('active'),
})

type CreateUserFormData = z.infer<typeof createUserSchema>

const roles = ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT'] as const

interface UserWithRoles extends User {
  roles?: string[]
}

export function UserManagementPage() {
  const { state } = useAuth()
  const [users, setUsers] = useState<UserWithRoles[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isRemoveRoleModalOpen, setIsRemoveRoleModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [selectedRole, setSelectedRole] = useState<string>('')
  const [userRoles, setUserRoles] = useState<string[]>([])
  const [rolesLoading, setRolesLoading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [rolesMap, setRolesMap] = useState<Record<number, string[]>>({})

  const {
    register: registerCreate,
    handleSubmit: handleCreateSubmit,
    formState: { errors: createErrors },
    reset: resetCreateForm,
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      status: 'active',
    },
  })

  useEffect(() => {
    if (state.roles.includes('ADMIN')) {
      loadUsers()
    }
  }, [state.roles])

  const loadUsers = async () => {
    setError(null)
    setLoading(true)
    try {
      const data = await userService.list()
      setUsers(data)

      const rolesPromises = data.map(async (user) => {
        try {
          const roles = await userService.getUserRoles(user.user_id)
          return { userId: user.user_id, roles }
        } catch (err) {
          console.error(`Failed to load roles for user ${user.user_id}:`, err)
          return { userId: user.user_id, roles: [] }
        }
      })

      const rolesResults = await Promise.all(rolesPromises)
      const newRolesMap: Record<number, string[]> = {}
      rolesResults.forEach(({ userId, roles }) => {
        newRolesMap[userId] = roles
      })
      setRolesMap(newRolesMap)
    } catch (error) {
      console.error('Failed to load users:', error)
      let errorMessage = 'Data synchronization error.'
      if (error instanceof Error) errorMessage = error.message
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateUser = async (data: CreateUserFormData) => {
    setProcessing(true)
    setError(null)
    try {
      await userService.create(data)
      setIsCreateModalOpen(false)
      resetCreateForm()
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Institutional record creation failed')
    } finally {
      setProcessing(false)
    }
  }

  const handleUpdateStatus = async (user: User, newStatus: string) => {
    setProcessing(true)
    setError(null)
    try {
      await userService.updateStatus(user.user_id, newStatus)
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed')
    } finally {
      setProcessing(false)
    }
  }

  const loadUserRoles = async (userId: number) => {
    setRolesLoading(true)
    try {
      const roles = await userService.getUserRoles(userId)
      setUserRoles(roles)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorization retrieval failed')
    } finally {
      setRolesLoading(false)
    }
  }

  const handleOpenRoleModal = async (user: User) => {
    setSelectedUser(user)
    setSelectedRole('')
    setIsRoleModalOpen(true)
    await loadUserRoles(user.user_id)
  }

  const handleAssignRole = async () => {
    if (!selectedUser || !selectedRole) return
    setProcessing(true)
    setError(null)
    try {
      await userService.assignRole(selectedUser.user_id, selectedRole)
      setSelectedRole('')
      await loadUserRoles(selectedUser.user_id)
      const updatedRoles = await userService.getUserRoles(selectedUser.user_id)
      setRolesMap(prev => ({ ...prev, [selectedUser.user_id]: updatedRoles }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role assignment failed')
    } finally {
      setProcessing(false)
    }
  }

  const handleRemoveRole = async (roleName: string) => {
    if (!selectedUser) return
    setProcessing(true)
    setError(null)
    try {
      await userService.removeRole(selectedUser.user_id, roleName)
      setIsRemoveRoleModalOpen(false)
      await loadUserRoles(selectedUser.user_id)
      const updatedRoles = await userService.getUserRoles(selectedUser.user_id)
      setRolesMap(prev => ({ ...prev, [selectedUser.user_id]: updatedRoles }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role removal failed')
    } finally {
      setProcessing(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!selectedUser) return
    setProcessing(true)
    setError(null)
    try {
      await userService.delete(selectedUser.user_id)
      setIsDeleteModalOpen(false)
      setIsRoleModalOpen(false)
      setSelectedUser(null)
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Record deletion failed')
    } finally {
      setProcessing(false)
    }
  }

  if (!state.roles.includes('ADMIN')) {
    return <div className="p-12 text-center text-secondary-500 font-bold uppercase tracking-widest">Unauthorized Access Restricted</div>
  }

  const columns = [
    { key: 'user_id', header: 'Archive ID', accessor: (u: User) => u.user_id },
    { key: 'username', header: 'Account ID', accessor: (u: User) => u.username },
    { key: 'full_name', header: 'Legal Name', accessor: (u: User) => u.full_name },
    { key: 'email', header: 'Institutional Email', accessor: (u: User) => u.email },
    {
      key: 'roles',
      header: 'Authorizations',
      render: (u: User) => {
        const roles = rolesMap[u.user_id] || []
        if (roles.length === 0) return <span className="text-[10px] text-secondary-300 italic">No roles assigned</span>
        return (
          <div className="flex flex-wrap gap-1">
            {roles.map(role => (
              <Badge key={role} variant="default" size="sm">{role}</Badge>
            ))}
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Access Status',
      render: (u: User) => (
        <div className="flex items-center gap-3">
          <Badge variant={u.status === 'active' ? 'success' : 'default'} size="sm">{u.status}</Badge>
          <select
            value={u.status}
            onChange={(e) => handleUpdateStatus(u, e.target.value)}
            className="text-[11px] font-bold uppercase tracking-wider px-2 py-1 bg-secondary-50 border border-secondary-200 rounded focus:ring-1 focus:ring-primary-500 outline-none"
            disabled={processing}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      )
    },
    {
      key: 'actions',
      header: 'System Controls',
      render: (u: User) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => handleOpenRoleModal(u)}
          disabled={processing}
          className="flex items-center gap-2"
        >
          <Settings size={14} />
          Manage
        </Button>
      ),
    },
  ]

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight">Identity & Access Management</h1>
          <p className="text-secondary-500 mt-2 font-medium">Administrative control over university personnel and system authorizations.</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} className="flex items-center gap-2">
          <UserPlus size={16} />
          Provision New User
        </Button>
      </div>

      {error && (
        <div className="bg-danger-50 border border-danger-100 p-4 rounded flex items-start gap-3">
          <AlertCircle className="text-danger-600 shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-bold text-danger-600 uppercase tracking-wider">System Exception</p>
            <p className="text-sm text-danger-700 mt-1">{error}</p>
            <button onClick={loadUsers} className="text-xs font-bold text-danger-600 underline mt-2 hover:text-danger-700">Synchronize Repository</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card-academic py-20 text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-800"></div>
          <p className="text-secondary-400 font-bold uppercase tracking-[0.2em] text-[10px]">Retrieving User Records</p>
        </div>
      ) : (
        <div className="bg-white rounded border border-secondary-200 overflow-hidden shadow-sm">
          <Table columns={columns} data={users} />
        </div>
      )}

      {/* Create User Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false)
          resetCreateForm()
        }}
        title="Provision Institutional Account"
        footer={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsCreateModalOpen(false)} disabled={processing}>Cancel</Button>
            <Button onClick={handleCreateSubmit(handleCreateUser)} disabled={processing}>
              {processing ? 'Provisioning...' : 'Complete Registration'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleCreateSubmit(handleCreateUser)} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Input label="Account ID (Username)" error={createErrors.username?.message} {...registerCreate('username')} />
          <Input label="Security Credential (Password)" type="password" error={createErrors.password?.message} {...registerCreate('password')} />
          <div className="md:col-span-2 space-y-6">
            <Input label="Full Legal Name" error={createErrors.full_name?.message} {...registerCreate('full_name')} />
            <Input label="Institutional Email" type="email" error={createErrors.email?.message} {...registerCreate('email')} />
            <div>
              <label className="block text-xs font-bold text-secondary-500 uppercase tracking-wider mb-2">Initial Account Status</label>
              <select {...registerCreate('status')} className="w-full px-3 py-2 bg-white border border-secondary-300 rounded text-sm outline-none focus:ring-2 focus:ring-primary-500/20">
                <option value="active">Active Access</option>
                <option value="inactive">Access Revoked</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Manage User Modal */}
      <Modal
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false)
          setSelectedUser(null)
          setSelectedRole('')
        }}
        title={`Access Credentials: ${selectedUser?.full_name || 'Personnel'}`}
        footer={
          <div className="flex justify-between w-full items-center">
            <Button variant="danger" size="sm" onClick={() => setIsDeleteModalOpen(true)} disabled={processing} className="flex items-center gap-2">
              <UserX size={14} /> Purge Records
            </Button>
            <Button variant="outline" onClick={() => setIsRoleModalOpen(false)} disabled={processing}>Close Panel</Button>
          </div>
        }
      >
        <div className="space-y-8">
          <section className="space-y-4">
            <h3 className="text-xs font-bold text-secondary-500 uppercase tracking-widest flex items-center gap-2">
              <Shield size={14} /> Current Authorizations
            </h3>
            <div className="bg-secondary-50 rounded p-4 border border-secondary-100">
              {rolesLoading ? (
                <p className="text-xs text-secondary-400 italic">Analyzing permissions...</p>
              ) : userRoles.length === 0 ? (
                <p className="text-xs text-secondary-400 italic">No system authorizations currently assigned.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {userRoles.map(role => (
                    <div key={role} className="flex items-center gap-2 bg-white border border-secondary-200 rounded px-3 py-1.5 shadow-sm">
                      <span className="text-xs font-bold text-primary-800">{role}</span>
                      <button onClick={() => { setSelectedRole(role); setIsRemoveRoleModalOpen(true); }} className="text-danger-400 hover:text-danger-600 transition-colors font-bold text-lg leading-none" disabled={processing}>&times;</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4 pt-4 border-t border-secondary-100">
            <div className="flex flex-col gap-4">
              <Select
                label="Provision New Authorization"
                options={roles.map(role => ({ value: role, label: role }))}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              />
              <Button onClick={handleAssignRole} disabled={processing || !selectedRole} className="w-fit">Grant Authority</Button>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isRemoveRoleModalOpen}
        onClose={() => { setIsRemoveRoleModalOpen(false); setSelectedRole(''); }}
        onConfirm={() => selectedRole && handleRemoveRole(selectedRole)}
        title="Revoke Authorization"
        message={`Warning: You are about to revoke the "${selectedRole}" authority from ${selectedUser?.full_name}. This will immediately restrict their system access.`}
        confirmText="Revoke Access"
        variant="danger"
        loading={processing}
      />

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteUser}
        title="Irreversible Record Purge"
        message={`ABSOLUTE WARNING: You are initiating a complete purge of "${selectedUser?.full_name || selectedUser?.username}" from the institutional records. This action cannot be rescinded.`}
        confirmText="Purge Record"
        variant="danger"
        loading={processing}
      />
    </div>
  )
}
