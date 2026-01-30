import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authService } from '../../services/authService'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { BookMarked, UserPlus, ShieldLock, Mail, User, Info } from 'lucide-react'

const registerSchema = z.object({
  username: z.string().min(3, 'Institutional ID must be at least 3 characters'),
  password: z.string().min(6, 'Credential must be at least 6 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your credential'),
  full_name: z.string().min(1, 'Legal name is required'),
  email: z.string().email('Invalid institutional email address'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Credentials do not match",
  path: ["confirmPassword"],
})

type RegisterFormData = z.infer<typeof registerSchema>

export function RegisterPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterFormData) => {
    setError(null)
    setLoading(true)
    try {
      await authService.register({
        username: data.username,
        password: data.password,
        full_name: data.full_name,
        email: data.email,
      })
      navigate('/login', { state: { message: 'Institutional registration successful. Please authenticate.' } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Institutional registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F9] py-16 px-4 font-sans flex flex-col items-center justify-center">
      <div className="max-w-[500px] w-full">
        <div className="text-center mb-10">
          <div className="flex items-center justify-center mb-6">
            <div className="bg-primary-900 text-white p-3 rounded shadow-sm">
              <BookMarked size={36} />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight leading-tight">Institutional Registration</h1>
          <p className="text-secondary-500 font-bold text-[11px] uppercase tracking-[0.2em] mt-3">Syllabus Management & Digitization Portal</p>
        </div>

        <div className="bg-white border border-secondary-200 shadow-sm p-10 rounded-md">
          <div className="flex items-center gap-3 mb-10 border-b border-secondary-100 pb-4">
            <div className="p-2 bg-secondary-100 text-secondary-600 rounded">
              <UserPlus size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-secondary-800 uppercase tracking-wider">Account Provisioning</h2>
              <p className="text-[10px] text-secondary-400 font-medium">Please provide your institutional details to request access.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-1">
                <Input
                  label="Institutional ID"
                  type="text"
                  placeholder="Username"
                  error={errors.username?.message}
                  {...register('username')}
                />
              </div>
              <div className="md:col-span-1">
                <Input
                  label="Legal Name"
                  type="text"
                  placeholder="Full Name"
                  error={errors.full_name?.message}
                  {...register('full_name')}
                />
              </div>
            </div>

            <Input
              label="Institutional Email"
              type="email"
              placeholder="email@university.edu"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input
                label="Security Credential"
                type="password"
                placeholder="Password"
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Confirm Credential"
                type="password"
                placeholder="Confirm Password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
            </div>

            {error && (
              <div className="bg-danger-50 border border-danger-100 text-danger-700 px-4 py-3 rounded text-[12px] font-bold flex items-start gap-3">
                <Info size={18} className="shrink-0 mt-0.5 text-danger-600" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full h-11" disabled={loading} variant="primary">
              {loading ? 'Processing Provisioning...' : 'Request Institutional Access'}
            </Button>

            <div className="text-center pt-4 border-t border-secondary-100">
              <p className="text-[11px] text-secondary-400 font-bold uppercase tracking-widest">
                Existing Account?{' '}
                <Link to="/login" className="text-primary-800 hover:text-primary-900 border-b border-primary-800 pb-0.5 transition-colors">
                  Authenticate Instead
                </Link>
              </p>
            </div>
          </form>
        </div>

        <div className="mt-12 text-center">
          <p className="text-[10px] text-secondary-300 font-bold uppercase tracking-[0.3em]">&copy; 2026 Academic Information Systems</p>
        </div>
      </div>
    </div>
  )
}
