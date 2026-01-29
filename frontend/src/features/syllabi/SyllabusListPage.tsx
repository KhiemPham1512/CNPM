import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { syllabusService } from '../../services/syllabusService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../app/store/authContext'
import { EmptyState } from '../../components/ui/EmptyState'

export function SyllabusListPage() {
  const { state } = useAuth()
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
      // If lecturer and showMineOnly is true, use mine=true filter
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

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(s => s.lifecycle_status === statusFilter)
    }

    // Filter by search query (search in syllabus_id, subject_id, program_id)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(s =>
        s.syllabus_id.toString().includes(query) ||
        (s.subject_name || '').toLowerCase().includes(query) ||
        (s.program_name || '').toLowerCase().includes(query) ||
        (s.owner_name || '').toLowerCase().includes(query)
      )
    }

    // Sort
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

  const canCreate = state.roles.includes('LECTURER') || state.roles.includes('ADMIN')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Syllabi</h1>
          <p className="text-gray-600">Manage, review, and publish syllabi in one place.</p>
        </div>
        {canCreate && (
          <Link to="/app/syllabi/new">
            <Button>Create Syllabus</Button>
          </Link>
        )}
      </div>

      <div className="card p-6">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <Input
                placeholder="Search by syllabus ID or names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="md:col-span-3">
              <Select
                options={[
                  { value: 'all', label: 'All Statuses' },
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
            <div className="md:col-span-3">
              <Select
                options={[
                  { value: 'recent', label: 'Sort: Most recent' },
                  { value: 'oldest', label: 'Sort: Oldest' },
                  { value: 'status', label: 'Sort: Status' },
                  { value: 'id', label: 'Sort: ID' },
                ]}
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
              />
            </div>
          </div>

          {isLecturer && (
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMineOnly}
                  onChange={(e) => setShowMineOnly(e.target.checked)}
                  className="mr-2 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-700">My syllabi only</span>
              </label>
              <div className="text-sm text-gray-500">
                {loading ? 'Loading…' : `${filteredSyllabi.length} result${filteredSyllabi.length === 1 ? '' : 's'}`}
              </div>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card card-hover p-5 animate-pulse">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 w-full">
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
                <div className="h-6 bg-gray-200 rounded-full w-24" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="h-3 bg-gray-200 rounded w-full" />
                <div className="h-3 bg-gray-200 rounded w-full" />
              </div>
              <div className="mt-5 flex gap-2">
                <div className="h-9 bg-gray-200 rounded-lg w-24" />
                <div className="h-9 bg-gray-200 rounded-lg w-28" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredSyllabi.length === 0 ? (
        <EmptyState
          title="No syllabi found"
          description="Try adjusting your filters or create a new syllabus draft."
          icon={<span className="text-xl">📚</span>}
          action={
            canCreate ? (
              <Link to="/app/syllabi/new">
                <Button>Create Syllabus</Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredSyllabi.map((s) => {
            const canEdit = canEditSyllabus(s)
            return (
              <div key={s.syllabus_id} className="card card-hover p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Syllabus</p>
                    <h3 className="text-lg font-semibold text-gray-900 leading-tight">
                      {s.subject_name || `Syllabus #${s.syllabus_id}`}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {s.program_name || `Program ${s.program_id}`}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={s.lifecycle_status} />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="text-gray-600">
                    <span className="text-gray-500">Owner:</span> {s.owner_name || s.owner_lecturer_id}
                  </div>
                  <div className="text-gray-600 text-right">
                    <span className="text-gray-500">Created:</span> {formatDate(s.created_at)}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link to={`/app/syllabi/${s.syllabus_id}`}>
                    <Button variant="outline" size="sm">View</Button>
                  </Link>
                  {canEdit ? (
                    <Link to={`/app/syllabi/${s.syllabus_id}/edit`}>
                      <Button size="sm">Continue editing</Button>
                    </Link>
                  ) : (
                    <Link to={`/app/syllabi/${s.syllabus_id}/compare`}>
                      <Button variant="secondary" size="sm">Compare versions</Button>
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
