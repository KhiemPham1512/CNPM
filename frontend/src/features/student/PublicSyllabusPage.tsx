import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { publicService } from '../../services/publicService'
import { Syllabus } from '../../types'
import { formatDate } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useAuth } from '../../app/store/authContext'
import { BookMarked, Info, MessageSquare, Sparkles, BookOpen, User, Calendar, ShieldCheck, ArrowUpRight } from 'lucide-react'

export function PublicSyllabusPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { state } = useAuth()
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null)
  const [loading, setLoading] = useState(true)
  const isAuthenticated = !!state.user

  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Feedback state
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false)
  const [feedbackContent, setFeedbackContent] = useState('')
  const [feedbackRating, setFeedbackRating] = useState(0)

  useEffect(() => {
    if (id) {
      loadSyllabus(parseInt(id))
    }
  }, [id])

  const loadSyllabus = async (syllabusId: number) => {
    try {
      const data = await publicService.getPublicSyllabus(syllabusId)
      if (data) {
        setSyllabus(data)
      }
    } catch (err) {
      console.error('Failed to load syllabus:', err)
      setError(err instanceof Error ? err.message : 'Academic record retrieval failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitFeedback = async () => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }

    if (!id || !feedbackContent.trim()) {
      setError('Feedback content is required')
      return
    }

    try {
      setProcessing(true)
      setError(null)
      await publicService.submitFeedback(parseInt(id), feedbackContent.trim(), feedbackRating || undefined)
      setSuccess('Institutional feedback recorded successfully.')
      setIsFeedbackModalOpen(false)
      setFeedbackContent('')
      setFeedbackRating(0)
      setTimeout(() => setSuccess(null), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Record submission failed')
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-800"></div>
          <p className="text-secondary-400 font-bold uppercase tracking-widest text-[10px]">Retrieving Academic Record</p>
        </div>
      </div>
    )
  }

  if (!syllabus) {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center p-6">
        <div className="bg-white rounded border border-secondary-200 shadow-sm p-12 text-center max-w-md">
          <BookMarked size={48} className="mx-auto text-secondary-200 mb-6" />
          <h2 className="text-xl font-bold text-primary-900 tracking-tight mb-2">Record Restricted or Not Found</h2>
          <p className="text-secondary-500 text-sm font-medium mb-4">
            {error || 'This academic syllabus may not be published for public access or has been archived by the institution.'}
          </p>
          <div className="text-[9px] text-secondary-300 font-mono bg-secondary-50 p-2 rounded border border-secondary-100 overflow-hidden text-left">
            Diagnostic: ID={id} AUTH={isAuthenticated ? 'YES' : 'NO'} SYL={syllabus ? 'YES' : 'NO'} ERR={error || 'NONE'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F7F9] py-12 px-6">
      <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in duration-500">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b border-secondary-200 pb-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-bold text-primary-600 uppercase tracking-widest bg-primary-50 px-2 py-1 rounded">Official Course Record</span>
            </div>
            <h1 className="text-3xl font-bold text-primary-950 tracking-tight leading-tight">
              {syllabus.subject_name || `Academic Record #${syllabus.syllabus_id}`}
            </h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-secondary-500 font-medium">
              <span className="flex items-center gap-2">
                <span className="text-secondary-300 font-bold text-[10px] uppercase">Archive ID</span>
                #{syllabus.syllabus_id}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-secondary-300 font-bold text-[10px] uppercase">Degree Program</span>
                {syllabus.program_id}
              </span>
            </div>
          </div>
          <div className="shrink-0 pt-2">
            <StatusBadge status={syllabus.lifecycle_status} />
          </div>
        </div>

        {success && (
          <div className="bg-success-50 border border-success-100 p-4 rounded flex items-center gap-3 text-success-700 text-sm font-bold animate-in slide-in-from-top-4">
            <ShieldCheck size={18} />
            {success}
          </div>
        )}

        <div className="bg-white border border-secondary-200 rounded shadow-sm overflow-hidden divide-y divide-secondary-100">
          {/* Institutional Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-secondary-100 bg-secondary-50/30">
            <div className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white rounded shadow-sm text-secondary-400">
                  <User size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-secondary-400 uppercase tracking-widest leading-none mb-1">Lead Curator</p>
                  <p className="text-sm font-bold text-secondary-800">Lecturer ID: {syllabus.owner_lecturer_id}</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white rounded shadow-sm text-secondary-400">
                  <BookOpen size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-secondary-400 uppercase tracking-widest leading-none mb-1">Subject Code</p>
                  <p className="text-sm font-bold text-secondary-800">{syllabus.subject_id}</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white rounded shadow-sm text-secondary-400">
                  <Calendar size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-secondary-400 uppercase tracking-widest leading-none mb-1">Date Published</p>
                  <p className="text-sm font-bold text-secondary-800">{formatDate(syllabus.created_at)}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-10 space-y-12">
            {/* Interaction Section */}
            <section className="space-y-4 pt-4 border-t border-secondary-100 flex flex-col items-center gap-6">
              <div className="text-center">
                <p className="text-xs font-bold text-secondary-500 mb-1">Notice any discrepancies in this record?</p>
                <p className="text-[10px] text-secondary-400 uppercase tracking-widest font-bold">
                  {isAuthenticated ? "Select 'Provide Feedback' below" : "Sign in to contribute formal feedback"}
                </p>
              </div>
              <Button
                variant={isAuthenticated ? "primary" : "outline"}
                className="flex items-center gap-2 h-11 px-8 rounded-full shadow-sm"
                onClick={() => isAuthenticated ? setIsFeedbackModalOpen(true) : navigate('/login')}
              >
                <MessageSquare size={16} />
                {isAuthenticated ? "Provide Scholarly Feedback" : "Sign In to Provide Feedback"}
              </Button>
            </section>

            {/* AI Summary Section */}
            {syllabus.ai_summary && (
              <section className="space-y-6">
                <h2 className="text-xs font-bold text-secondary-400 uppercase tracking-widest flex items-center gap-2">
                  <Sparkles size={14} className="text-primary-600" /> Academic Assistant Digest
                </h2>
                <div className="bg-primary-50/50 rounded border border-primary-100 p-8 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-5">
                    <Sparkles size={120} />
                  </div>
                  <div className="relative z-10">
                    <p className="text-primary-900 text-sm leading-relaxed font-medium whitespace-pre-wrap">{syllabus.ai_summary.summary_text}</p>
                    <div className="mt-8 pt-4 border-t border-primary-100 flex items-center gap-3">
                      <Info size={14} className="text-primary-400" />
                      <p className="text-[11px] text-primary-500 font-bold uppercase tracking-wider">
                        Institutional Disclaimer: AI-generated digest. Always refer to original documentation.
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}


            {/* Syllabus Content */}
            <section className="space-y-10">
              <h2 className="text-xs font-bold text-secondary-400 uppercase tracking-widest flex items-center gap-2">
                <BookOpen size={14} /> Formal Specification
              </h2>

              {syllabus.sections && syllabus.sections.length > 0 ? (
                <div className="space-y-12">
                  {syllabus.sections.map((section) => (
                    <div key={section.section_id} className="scroll-mt-24">
                      <h3 className="text-lg font-bold text-primary-900 mb-4 flex items-center gap-3">
                        <span className="w-1.5 h-6 bg-primary-600 rounded-full"></span>
                        {section.title}
                      </h3>
                      <div className="prose prose-sm max-w-none text-secondary-700 bg-white border border-secondary-100 rounded-lg p-8 shadow-sm leading-relaxed">
                        {section.content_text ? (
                          <div className="whitespace-pre-wrap">{section.content_text}</div>
                        ) : (
                          <p className="italic text-secondary-400">No content provided for this section.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="prose prose-sm max-w-none text-secondary-700 bg-white border border-secondary-100 rounded p-10 shadow-inner min-h-[200px] flex items-center justify-center">
                  <p className="italic text-secondary-400">Formal syllabus content records are being digitized...</p>
                </div>
              )}
            </section>

            {/* Attachments Section */}
            {syllabus.files && syllabus.files.length > 0 && (
              <section className="space-y-6">
                <h2 className="text-xs font-bold text-secondary-400 uppercase tracking-widest flex items-center gap-2">
                  <ShieldCheck size={14} /> Official Attachments
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {syllabus.files.map((file) => (
                    <a
                      key={file.file_id}
                      href={file.public_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-4 bg-white border border-secondary-200 rounded-lg hover:border-primary-400 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-secondary-50 rounded text-secondary-400 group-hover:text-primary-600 transition-colors">
                          <BookMarked size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-secondary-800 line-clamp-1">{file.file_name}</p>
                          <p className="text-[10px] text-secondary-400 font-bold uppercase">
                            {file.file_type.split('/')[1]?.toUpperCase() || 'FILE'} • {(file.file_size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight size={16} className="text-secondary-300 group-hover:text-primary-600" />
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        {/* Support Footer */}
        <div className="text-center pt-8 border-t border-secondary-200">
          <p className="text-[11px] text-secondary-400 font-bold uppercase tracking-[0.3em]">Institutional Repository &copy; 2026 SMD System</p>
        </div>
      </div>

      {/* Feedback Modal */}
      <Modal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        title="Institutional Record Feedback"
        footer={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsFeedbackModalOpen(false)} disabled={processing}>Cancel</Button>
            <Button onClick={handleSubmitFeedback} disabled={processing || !feedbackContent.trim()}>
              {processing ? 'Submitting...' : 'Identify Record Issue'}
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {error && (
            <div className="bg-danger-50 border border-danger-100 p-3 rounded text-danger-700 text-xs font-bold flex items-center gap-2">
              <Info size={14} /> {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-secondary-500 uppercase tracking-widest mb-3">Record Quality Assessment</label>
            <div className="grid grid-cols-6 gap-2">
              {[0, 1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  onClick={() => setFeedbackRating(val)}
                  className={`py-2 text-sm font-bold rounded border transition-all ${feedbackRating === val ? 'bg-primary-800 border-primary-800 text-white' : 'bg-white border-secondary-200 text-secondary-600 hover:border-secondary-400'
                    }`}
                >
                  {val === 0 ? 'N/A' : val}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-secondary-500 uppercase tracking-widest mb-3">Formal Observation / Report</label>
            <textarea
              value={feedbackContent}
              onChange={(e) => setFeedbackContent(e.target.value)}
              placeholder="Provide a detailed report on record accuracy or presentation issues..."
              rows={6}
              className="w-full px-3 py-3 bg-white border border-secondary-300 rounded text-sm outline-none focus:ring-2 focus:ring-primary-500/20 resize-none transition-all"
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
