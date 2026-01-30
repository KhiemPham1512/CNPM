import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '../../app/store/authContext'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { Eye, EyeOff, BookMarked, ShieldCheck, Lock } from 'lucide-react'

const loginSchema = z.object({
  username: z.string().min(1, 'Institutional ID is required'),
  password: z.string().min(1, 'Security credential is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setError(null)
    setLoading(true)
    try {
      await login(data.username, data.password)
      navigate('/app/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please check credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F7F9] px-4 font-sans">
      <div className="max-w-[440px] w-full">
        <div className="text-center mb-10">
          <div className="flex items-center justify-center mb-6">
            <div className="bg-primary-900 text-white p-3 rounded shadow-sm">
              <BookMarked size={36} />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight leading-tight">Syllabus Management & Digitization</h1>
          <p className="text-secondary-500 font-bold text-[11px] uppercase tracking-[0.2em] mt-3">University Scholarly Repository</p>
        </div>

        <div className="bg-white border border-secondary-200 shadow-sm p-10 rounded-md">
          <div className="flex items-center gap-3 mb-8 border-b border-secondary-100 pb-4">
            <div className="p-2 bg-secondary-100 text-secondary-600 rounded">
              <Lock size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-secondary-800 uppercase tracking-wider">Authorized Access</h2>
              <p className="text-[10px] text-secondary-400 font-medium">Please authenticate to continue to the system.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <Input
              label="Institutional ID"
              type="text"
              placeholder="Username"
              error={errors.username?.message}
              {...register('username')}
            />

            <div className="w-full">
              <label className="block text-xs font-bold text-secondary-500 uppercase tracking-wider mb-2">Security Credential</label>
              <div className="relative group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  className={`
                    w-full px-3 py-2 pr-10 bg-white border border-secondary-300 rounded
                    text-secondary-900 text-sm placeholder-secondary-400
                    focus:outline-none focus:ring-2 focus:ring-primary-500/10 focus:border-primary-500 transition-all
                    disabled:opacity-50 disabled:cursor-not-allowed
                    ${errors.password ? 'border-danger-600' : ''}
                  `}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-secondary-400 hover:text-primary-800 transition-colors"
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password?.message && (
                <p className="mt-1 text-xs font-semibold text-danger-600">{errors.password.message}</p>
              )}
            </div>

            {error && (
              <div className="bg-danger-50 border border-danger-100 text-danger-700 px-4 py-3 rounded text-[12px] font-bold flex items-start gap-3">
                <ShieldCheck size={18} className="shrink-0 mt-0.5 text-danger-600" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full h-11" disabled={loading} variant="primary">
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
            </Button>
          </form>
        </div>

        <div className="mt-12 text-center space-y-4">
          <p className="text-[11px] text-secondary-400 font-bold uppercase tracking-widest">
            Institutional Technical Support: <span className="text-secondary-600 underline cursor-pointer">Contact Administration</span>
          </p>
          <div className="flex justify-center items-center gap-6 text-[10px] text-secondary-300 font-bold uppercase tracking-widest pt-4 border-t border-secondary-100">
            <span>Security Policy</span>
            <span>Usage Guidelines</span>
            <span>&copy; 2026 SMD System</span>
          </div>
        </div>
      </div>
    </div>
  )
}
