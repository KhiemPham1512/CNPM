import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { publicService } from '../../services/publicService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'

export function PublicSearchPage() {
  const [filteredSyllabi, setFilteredSyllabi] = useState<Syllabus[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sort, setSort] = useState<'recent' | 'oldest' | 'id'>('recent')

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadPublishedSyllabi(searchQuery)
    }, 400)
    return () => clearTimeout(timeoutId)
  }, [searchQuery])

  const loadPublishedSyllabi = async (search?: string) => {
    setLoading(true)
    try {
      const query = search?.trim() || undefined
      const data = await publicService.searchSyllabi(query)
      const rows = [...data]
      if (sort === 'recent') {
        rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      } else if (sort === 'oldest') {
        rows.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      } else if (sort === 'id') {
        rows.sort((a, b) => a.syllabus_id - b.syllabus_id)
      }
      setFilteredSyllabi(rows)
    } catch (error) {
      console.error('Failed to load published syllabi:', error)
      setFilteredSyllabi([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="page-container">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Syllabus Search</h1>
          <p className="text-gray-600">Browse published syllabi in a clean, academic catalog.</p>
        </div>

        <div className="card p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-9">
              <Input
                placeholder="Search by syllabus / subject / program…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <p className="mt-2 text-sm text-gray-500">
                Tip: search by subject code/name or IDs (syllabus / subject / program).
              </p>
            </div>
            <div className="md:col-span-3">
              <Select
                options={[
                  { value: 'recent', label: 'Sort: Most recent' },
                  { value: 'oldest', label: 'Sort: Oldest' },
                  { value: 'id', label: 'Sort: ID' },
                ]}
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="card card-hover p-5 animate-pulse">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2 w-full">
                    <div className="h-4 bg-gray-200 rounded w-2/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                  <div className="h-6 bg-gray-200 rounded-full w-20" />
                </div>
                <div className="mt-4 space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-gray-600">
                {filteredSyllabi.length} result{filteredSyllabi.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSyllabi.length === 0 ? (
                <div className="col-span-full">
                  <div className="card p-10 text-center">
                    <div className="mx-auto h-12 w-12 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center mb-4">
                      <span className="text-xl">🔎</span>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {searchQuery ? 'No syllabi match your search' : 'No published syllabi available'}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      Try a different keyword or check back later.
                    </p>
                  </div>
                </div>
              ) : (
                filteredSyllabi.map(syllabus => (
                  <Link
                    key={syllabus.syllabus_id}
                    to={`/public/syllabi/${syllabus.syllabus_id}`}
                    className="card card-hover p-5 block"
                  >
                    <div className="flex items-start justify-between mb-3 gap-4">
                      <div>
                        <p className="text-sm text-gray-500">Syllabus</p>
                        <h3 className="text-lg font-semibold text-gray-900">#{syllabus.syllabus_id}</h3>
                      </div>
                      <StatusBadge status={syllabus.lifecycle_status} />
                    </div>
                    <div className="space-y-1 text-sm text-gray-700">
                      <p>Subject {syllabus.subject_id}</p>
                      <p>Program {syllabus.program_id}</p>
                    </div>
                    <p className="text-xs text-gray-500 mt-3">
                      Created {formatDate(syllabus.created_at)}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
