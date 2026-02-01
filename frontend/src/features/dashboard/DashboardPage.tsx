import { useEffect, useState } from 'react'
import { useAuth } from '../../app/store/authContext'
import { Link } from 'react-router-dom'
import { syllabusService } from '../../services/syllabusService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import {
  BookOpen,
  FileEdit,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  History,
  FileText,
  Search,
  GraduationCap,
  Sparkles
} from 'lucide-react'

export function DashboardPage() {
  const [syllabi, setSyllabi] = useState<Syllabus[]>([])
  const [loading, setLoading] = useState(true)
  const { state: { roles } } = useAuth()
  const isLecturer = roles.includes('LECTURER')
  const isStudent = roles.includes('STUDENT')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const data = isStudent ? await syllabusService.listPublished() : await syllabusService.list()
      setSyllabi(data)
    } catch (error) {
      console.error('Failed to load syllabi:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusCount = (status: string) => {
    return syllabi.filter(s => s.lifecycle_status === status).length
  }

  const recentSyllabi = [...syllabi]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-800 mb-4"></div>
          <p className="text-secondary-500 font-medium">Loading university repository...</p>
        </div>
      </div>
    )
  }

  if (isStudent) {
    return (
      <div className="page-container space-y-10 animate-in fade-in duration-500">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
          <div>
            <h1 className="text-2xl font-bold text-primary-900 tracking-tight">Academic Resource Center</h1>
            <p className="text-secondary-500 mt-2 font-medium">
              Discover and access the latest course specifications and educational standards.
            </p>
          </div>
          <Link to="/public/search" className="flex items-center gap-2 w-fit px-6 py-3 bg-primary-900 text-white rounded font-bold hover:bg-primary-800 transition-colors shadow-sm">
            <Search size={18} />
            Explore Repository
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard
            title="Available Library"
            value={syllabi.length}
            icon={BookOpen}
            variant="primary"
          />
          <StatCard
            title="Total Programs"
            value={new Set(syllabi.map(s => s.program_id)).size}
            icon={GraduationCap}
            variant="secondary"
          />
          <StatCard
            title="Verified Records"
            value={syllabi.length}
            icon={CheckCircle2}
            variant="success"
          />
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-secondary-100 pb-4">
            <h2 className="text-lg font-bold text-primary-900 flex items-center gap-2">
              <Sparkles size={20} className="text-primary-700" />
              Recent Curricular Updates
            </h2>
            <Link to="/public/search" className="text-primary-700 text-sm font-bold hover:underline flex items-center gap-1">
              View Complete Catalog <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {recentSyllabi.length === 0 ? (
              <div className="card-academic py-12 text-center">
                <p className="text-secondary-400 italic font-medium">No published records found in the repository.</p>
              </div>
            ) : (
              recentSyllabi.map(syllabus => (
                <Link
                  key={syllabus.syllabus_id}
                  to={`/public/syllabi/${syllabus.syllabus_id}`}
                  className="block group"
                >
                  <div className="card-academic hover:border-primary-300 flex items-center justify-between p-5 transition-all">
                    <div className="flex items-center gap-5">
                      <div className="bg-secondary-50 p-3 rounded text-secondary-400 group-hover:bg-primary-50 group-hover:text-primary-600 transition-colors">
                        <BookOpen size={20} />
                      </div>
                      <div>
                        <h3 className="font-bold text-secondary-900 group-hover:text-primary-800 transition-colors">
                          {syllabus.subject_name || `Academic Record #${syllabus.syllabus_id}`}
                        </h3>
                        <p className="text-xs text-secondary-400 font-bold uppercase tracking-wider mt-1">
                          Officially published on {formatDate(syllabus.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1 bg-success-50 text-success-700 rounded-full text-[10px] font-bold uppercase tracking-widest border border-success-100">
                      <CheckCircle2 size={12} /> Verified
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight">Academic Dashboard</h1>
          <p className="text-secondary-500 mt-2 font-medium">
            System overview and syllabus lifecycle management.
          </p>
        </div>
        {isLecturer && (
          <Link to="/app/syllabi/new" className="btn-primary flex items-center gap-2 w-fit">
            <BookOpen size={18} />
            Create New Syllabus
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Repository"
          value={syllabi.length}
          icon={FileText}
          variant="primary"
        />
        <StatCard
          title="Draft Status"
          value={getStatusCount('DRAFT')}
          icon={FileEdit}
          variant="secondary"
        />
        <StatCard
          title="Review Queue"
          value={getStatusCount('PENDING_REVIEW')}
          icon={Clock}
          variant="warning"
        />
        <StatCard
          title="Fully Published"
          value={getStatusCount('PUBLISHED')}
          icon={CheckCircle2}
          variant="success"
        />
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-secondary-100 pb-4">
          <h2 className="text-lg font-bold text-primary-900 flex items-center gap-2">
            <History size={20} className="text-primary-700" />
            Recent Academic Contributions
          </h2>
          <Link
            to={roles.includes('STUDENT') ? "/public/search" : "/app/syllabi"}
            className="text-primary-700 text-sm font-bold hover:underline flex items-center gap-1"
          >
            Browse All Records <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {recentSyllabi.length === 0 ? (
            <div className="card-academic py-12 text-center">
              <p className="text-secondary-400 italic font-medium">No recent activity detected in the institutional repository.</p>
            </div>
          ) : (
            recentSyllabi.map(syllabus => (
              <Link
                key={syllabus.syllabus_id}
                to={`/app/syllabi/${syllabus.syllabus_id}`}
                className="block group"
              >
                <div className="card-academic hover:border-primary-300 flex items-center justify-between p-5 transition-all">
                  <div className="flex items-center gap-5">
                    <div className="bg-secondary-50 p-3 rounded text-secondary-400 group-hover:bg-primary-50 group-hover:text-primary-600 transition-colors">
                      <BookOpen size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-secondary-900 group-hover:text-primary-800 transition-colors">
                        {syllabus.subject_name || `Syllabus #${syllabus.syllabus_id}`}
                      </h3>
                      <p className="text-xs text-secondary-400 font-bold uppercase tracking-wider mt-1">
                        Archived on {formatDate(syllabus.created_at)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={syllabus.lifecycle_status} />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

interface StatCardProps {
  title: string
  value: number
  icon: any
  variant?: 'primary' | 'secondary' | 'success' | 'warning'
}

function StatCard({ title, value, icon: Icon, variant = 'primary' }: StatCardProps) {
  const variantMap = {
    primary: 'border-primary-100 bg-white text-primary-800',
    secondary: 'border-secondary-100 bg-white text-secondary-600',
    success: 'border-success-100 bg-white text-success-600',
    warning: 'border-warning-100 bg-white text-warning-600',
  }

  const iconBgMap = {
    primary: 'bg-primary-50 text-primary-700',
    secondary: 'bg-secondary-50 text-secondary-600',
    success: 'bg-success-50 text-success-600',
    warning: 'bg-warning-50 text-warning-600',
  }

  return (
    <div className={`card-academic border-l-4 ${variantMap[variant]} flex flex-col justify-between h-32`}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold text-secondary-400 uppercase tracking-widest">{title}</p>
        <div className={`${iconBgMap[variant]} p-1.5 rounded`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="text-3xl font-bold text-primary-900">{value}</p>
    </div>
  )
}
