import { useEffect, useState, useCallback } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { syllabusService } from '../../services/syllabusService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../app/store/authContext'
import { EmptyState } from '../../components/ui/EmptyState'
import { Search, Filter, Hash, User as UserIcon, Calendar, BookOpen } from 'lucide-react'

export function SyllabusListPage() {
  const { state } = useAuth()

  // If user is a student, they should use the public search interface instead
  if (state.roles.includes('STUDENT')) {
    return <Navigate to="/public/search" replace />
  }

  const [syllabi, setSyllabi] = useState<Syllabus[]>([])
  const [filteredSyllabi, setFilteredSyllabi] = useState<Syllabus[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showMineOnly, setShowMineOnly] = useState(false)
  const [sort, setSort] = useState<'recent' | 'oldest' | 'status' | 'id'>('recent')

  const isLecturer = state.roles.includes('LECTURER')
  const isOwner = (syllabus: Syllabus) => syllabus.owner_lecturer_id === state.user?.user_id
  const canEditSyllabus = (syllabus: Syllabus) =>
    syllabus.lifecycle_status === 'DRAFT' &&
    isLecturer &&
    isOwner(syllabus)

  const loadSyllabi = useCallback(async () => {
    try {
      setLoading(true)
      const data = await syllabusService.list(isLecturer && showMineOnly)
      setSyllabi(data)
    } catch (error) {
      console.error('Failed to load syllabi:', error)
    } finally {
      setLoading(false)
    }
  }, [isLecturer, showMineOnly])

  const filterSyllabi = useCallback(() => {
    let filtered = [...syllabi]

    if (statusFilter !== 'all') {
      filtered = filtered.filter(s => s.lifecycle_status === statusFilter)
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(s =>
        s.syllabus_id.toString().includes(query) ||
        (s.subject_name || '').toLowerCase().includes(query) ||
        (s.program_name || '').toLowerCase().includes(query) ||
        (s.owner_name || '').toLowerCase().includes(query)
      )
    }

    if (sort === 'recent') {
      filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    } else if (sort === 'oldest') {
      filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    } else if (sort === 'status') {
      filtered.sort((a, b) => a.lifecycle_status.localeCompare(b.lifecycle_status))
    } else if (sort === 'id') {
      filtered.sort((a, b) => a.syllabus_id - b.syllabus_id)
    }

    setFilteredSyllabi(filtered)
  }, [syllabi, searchQuery, statusFilter, sort])

  useEffect(() => {
    void loadSyllabi()
  }, [loadSyllabi])

  useEffect(() => {
    filterSyllabi()
  }, [filterSyllabi])

  const canCreate = state.roles.includes('LECTURER')

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight">University Syllabus Repository</h1>
          <p className="text-secondary-500 mt-2 font-medium">Official records of academic curricula and course specifications.</p>
        </div>
        {canCreate && (
          <Link to="/app/syllabi/new">
            <Button className="flex items-center gap-2">
              <BookOpen size={16} />
              Create New Syllabus
            </Button>
          </Link>
        )}
      </div>

      <div className="card-academic bg-secondary-50/50 border-secondary-200 p-6">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-secondary-400">
                  <Search size={16} />
                </div>
                <Input
                  className="pl-10"
                  placeholder="Search by ID, subject, or curator..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-secondary-400">
                  <Filter size={16} />
                </div>
                <Select
                  className="pl-10"
                  options={[
                    { value: 'all', label: 'All Lifecycle Statuses' },
                    { value: 'DRAFT', label: 'Draft' },
                    { value: 'PENDING_REVIEW', label: 'Pending Review' },
                    { value: 'PENDING_APPROVAL', label: 'Pending Approval' },
                    { value: 'APPROVED', label: 'Approved' },
                    { value: 'PUBLISHED', label: 'Published' },
                  ]}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <Select
                options={[
                  { value: 'recent', label: 'Sort: Most Recent' },
                  { value: 'oldest', label: 'Sort: Oldest' },
                  { value: 'status', label: 'Sort: Lifecycle' },
                  { value: 'id', label: 'Sort: Archive ID' },
                ]}
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {isLecturer ? (
              <label className="flex items-center cursor-pointer group">
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={showMineOnly}
                    onChange={(e) => setShowMineOnly(e.target.checked)}
                    className="w-4 h-4 text-primary-800 border-secondary-300 rounded focus:ring-primary-800 transition-colors"
                  />
                </div>
                <span className="ml-2 text-xs font-bold text-secondary-600 uppercase tracking-widest group-hover:text-primary-800 transition-colors">
                  Show my records only
                </span>
              </label>
            ) : <div />}
            <div className="text-[11px] font-bold text-secondary-400 uppercase tracking-widest">
              {loading ? 'Analyzing repository...' : `Archive contains ${filteredSyllabi.length} matching record${filteredSyllabi.length === 1 ? '' : 's'}`}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card-academic h-48 animate-pulse bg-white border-secondary-100" />
          ))}
        </div>
      ) : filteredSyllabi.length === 0 ? (
        <EmptyState
          title="Archive Search Results Empty"
          description="We could not find any syllabus matching your current filter criteria."
          icon={<Search size={48} className="text-secondary-200" />}
          action={
            canCreate ? (
              <Link to="/app/syllabi/new">
                <Button variant="outline">Initialize New Draft</Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredSyllabi.map((s) => {
            const canEdit = canEditSyllabus(s)
            return (
              <div key={s.syllabus_id} className="card-academic hover:border-primary-200 transition-all flex flex-col group">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Hash size={12} className="text-primary-400" />
                      <span className="text-[10px] font-bold text-primary-500 uppercase tracking-widest">Record #{s.syllabus_id}</span>
                    </div>
                    <h3 className="text-lg font-bold text-secondary-900 leading-tight group-hover:text-primary-900 transition-colors truncate">
                      {s.subject_name || 'Unnamed Subject'}
                    </h3>
                    <p className="text-sm text-secondary-500 font-medium mt-1">
                      {s.program_name || `Program ID: ${s.program_id}`}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={s.lifecycle_status} />
                  </div>
                </div>

                <div className="mt-auto pt-6 border-t border-secondary-100 flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-2">
                      <UserIcon size={14} className="text-secondary-300" />
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold text-secondary-400 uppercase tracking-wider leading-none">Curator</p>
                        <p className="text-xs font-bold text-secondary-700 truncate mt-0.5">{s.owner_name || 'Institutional'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-secondary-300" />
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold text-secondary-400 uppercase tracking-wider leading-none">Last Entry</p>
                        <p className="text-xs font-bold text-secondary-700 truncate mt-0.5">{formatDate(s.created_at)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link to={`/app/syllabi/${s.syllabus_id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">Explore Record</Button>
                    </Link>
                    {canEdit ? (
                      <Link to={`/app/syllabi/${s.syllabus_id}/edit`} className="flex-1">
                        <Button size="sm" className="w-full">Modify Draft</Button>
                      </Link>
                    ) : (
                      <Link to={`/app/syllabi/${s.syllabus_id}/compare`} className="flex-1">
                        <Button variant="secondary" size="sm" className="w-full">Version History</Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
