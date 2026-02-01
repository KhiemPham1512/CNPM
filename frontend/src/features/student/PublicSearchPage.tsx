import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { publicService } from '../../services/publicService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { EmptyState } from '../../components/ui/EmptyState'
import { Search, Hash, BookOpen, GraduationCap, Calendar } from 'lucide-react'
import { Button } from '../../components/ui/Button'

export function PublicSearchPage() {
  const [filteredSyllabi, setFilteredSyllabi] = useState<Syllabus[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sort, setSort] = useState<'recent' | 'oldest' | 'id'>('recent')

  const loadPublishedSyllabi = useCallback(async (search?: string) => {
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
  }, [sort])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadPublishedSyllabi(searchQuery)
    }, 400)
    return () => clearTimeout(timeoutId)
  }, [searchQuery, loadPublishedSyllabi])

  return (
    <div className="min-h-screen bg-[#F4F7F9] py-12 px-6">
      <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-secondary-200 pb-8">
          <div>
            <h1 className="text-3xl font-bold text-primary-900 tracking-tight">Public Syllabus Catalog</h1>
            <p className="text-secondary-500 mt-2 font-medium">Access official published academic records and curriculum details.</p>
          </div>
        </div>

        <div className="card-academic bg-white border-secondary-200 p-8 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-secondary-400">
                  <Search size={18} />
                </div>
                <Input
                  className="pl-10 h-12"
                  placeholder="Search by subject code, name, or program..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <p className="mt-3 text-[11px] font-bold text-secondary-400 uppercase tracking-widest leading-none">
                Refine search by institutional identifiers or primary keywords.
              </p>
            </div>
            <div className="md:col-span-4">
              <Select
                className="h-12"
                options={[
                  { value: 'recent', label: 'Sort: Chronological (Newest)' },
                  { value: 'oldest', label: 'Sort: Chronological (Oldest)' },
                  { value: 'id', label: 'Sort: Institutional ID' },
                ]}
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card-academic h-48 animate-pulse bg-white border-secondary-100" />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-secondary-100 pb-4">
              <div className="text-[11px] font-bold text-secondary-400 uppercase tracking-[0.2em]">
                {filteredSyllabi.length} formal record{filteredSyllabi.length === 1 ? '' : 's'} available
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSyllabi.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    title="No Matching Records Found"
                    description="Our institutional repository does not contain records matching your search criteria."
                    icon={<Search size={48} className="text-secondary-200" />}
                  />
                </div>
              ) : (
                filteredSyllabi.map(syllabus => (
                  <Link
                    key={syllabus.syllabus_id}
                    to={`/public/syllabi/${syllabus.syllabus_id}`}
                    className="card-academic hover:border-primary-300 transition-all flex flex-col group bg-white shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Hash size={12} className="text-primary-400" />
                          <span className="text-[10px] font-bold text-primary-500 uppercase tracking-widest">Archive #{syllabus.syllabus_id}</span>
                        </div>
                        <h3 className="text-lg font-bold text-secondary-900 leading-tight group-hover:text-primary-900 transition-colors truncate">
                          {syllabus.subject_name || 'Academic Record'}
                        </h3>
                      </div>
                      <StatusBadge status={syllabus.lifecycle_status} />
                    </div>

                    <div className="mt-auto space-y-3 pt-4 border-t border-secondary-100">
                      <div className="flex items-center gap-2 text-secondary-500">
                        <BookOpen size={14} className="text-secondary-300 shrink-0" />
                        <span className="text-xs font-medium truncate">Subject ID: {syllabus.subject_id}</span>
                      </div>
                      <div className="flex items-center gap-2 text-secondary-500">
                        <GraduationCap size={14} className="text-secondary-300 shrink-0" />
                        <span className="text-xs font-medium truncate">Program: {syllabus.program_id}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2 text-secondary-400">
                          <Calendar size={12} />
                          <span className="text-[10px] font-bold uppercase tracking-wider">{formatDate(syllabus.created_at)}</span>
                        </div>
                        <Button variant="primary" className="h-8 px-4 text-[10px] font-bold uppercase tracking-widest rounded shadow-sm group-hover:bg-primary-900 transition-colors">
                          Access Record
                        </Button>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
