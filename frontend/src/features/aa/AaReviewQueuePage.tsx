import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { syllabusService } from '../../services/syllabusService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Table } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { ShieldCheck, RefreshCw, AlertCircle, Search, ArrowRight } from 'lucide-react'

export function AaReviewQueuePage() {
  const [syllabi, setSyllabi] = useState<Syllabus[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadPendingReviews()
  }, [])

  const loadPendingReviews = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await syllabusService.getAaPendingReviews()
      setSyllabi(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Institutional record synchronization failed.')
      console.error('Failed to load pending reviews:', err)
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    {
      key: 'syllabus_id',
      header: 'Archive ID',
      accessor: (s: Syllabus) => s.syllabus_id,
    },
    {
      key: 'subject',
      header: 'Academic Subject',
      accessor: (s: Syllabus) => s.subject_name || `ID: ${s.subject_id}`,
    },
    {
      key: 'program',
      header: 'Degree Program',
      accessor: (s: Syllabus) => s.program_name || `ID: ${s.program_id}`,
    },
    {
      key: 'owner',
      header: 'Curator',
      accessor: (s: Syllabus) => s.owner_name || s.owner_lecturer_id,
    },
    {
      key: 'status',
      header: 'Lifecycle Status',
      render: (s: Syllabus) => <StatusBadge status={s.lifecycle_status} />,
    },
    {
      key: 'created_at',
      header: 'Date Submitted',
      accessor: (s: Syllabus) => formatDate(s.created_at),
    },
    {
      key: 'actions',
      header: 'Approval Actions',
      render: (s: Syllabus) => (
        <Link to={`/app/aa/reviews/${s.syllabus_id}`}>
          <Button size="sm" variant="outline" className="flex items-center gap-2 group">
            Analyze Record <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </Button>
        </Link>
      ),
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-800"></div>
          <p className="text-secondary-400 font-bold uppercase tracking-widest text-[10px]">Accessing Approval Repository</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight flex items-center gap-3">
            <ShieldCheck className="text-primary-800" size={28} />
            Academic Affairs Approval Queue
          </h1>
          <p className="text-secondary-500 mt-2 font-medium">Final institutional verification of academic syllabi before publication.</p>
        </div>
        <Button onClick={loadPendingReviews} variant="outline" className="flex items-center gap-2">
          <RefreshCw size={16} /> Update Queue
        </Button>
      </div>

      {error && (
        <div className="bg-danger-50 border border-danger-100 p-4 rounded flex items-start gap-3">
          <AlertCircle className="text-danger-600 shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-bold text-danger-600 uppercase tracking-wider">System Exception</p>
            <p className="text-sm text-danger-700 mt-1">{error}</p>
          </div>
        </div>
      )}

      <div className="bg-white border border-secondary-200 rounded shadow-sm overflow-hidden">
        {syllabi.length === 0 ? (
          <div className="text-center py-20 bg-secondary-50/30 border-dashed border-2 border-secondary-100 m-6 rounded-lg pointer-events-none">
            <Search size={48} className="mx-auto text-secondary-200 mb-4" />
            <p className="text-lg font-bold text-secondary-800 tracking-tight">Zero Records Pending Approval</p>
            <p className="text-sm text-secondary-500 mt-2 max-w-sm mx-auto">All institutional records submitted for Academic Affairs review have been successfully processed.</p>
          </div>
        ) : (
          <Table columns={columns} data={syllabi} />
        )}
      </div>
    </div>
  )
}
