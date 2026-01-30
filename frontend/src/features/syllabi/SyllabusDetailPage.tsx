import { useEffect, useState, useCallback } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { syllabusService } from '../../services/syllabusService'
import { subjectService, Subject } from '../../services/subjectService'
import { programService, Program } from '../../services/programService'
import { Syllabus } from '../../types'
import { formatDateTime } from '../../utils/date'
import { StatusBadge } from '../../components/workflow/StatusBadge'
import { WorkflowTimeline } from '../../components/workflow/WorkflowTimeline'
import { WorkflowProgressBar } from '../../components/workflow/WorkflowProgressBar'
import { VersionAttachments } from '../../components/syllabi/VersionAttachments'
import { Tabs } from '../../components/ui/Tabs'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '../../app/store/authContext'
import { WORKFLOW_STATUS } from '../../constants/workflow'

const editSchema = z.object({
  subject_id: z.coerce.number().int().positive('Please select a subject'),
  program_id: z.coerce.number().int().positive('Please select a program'),
})

type EditFormData = z.infer<typeof editSchema>

export function SyllabusDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const { state } = useAuth()
  // When arriving from Create Draft (?version=...), show Attachments tab by default
  const defaultTab = searchParams.get('version') ? 'attachments' : undefined
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDeleteDraftModalOpen, setIsDeleteDraftModalOpen] = useState(false)
  const [deletingDraft, setDeletingDraft] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [workflowInfo, setWorkflowInfo] = useState<{
    version_id: number
    current_status: string
    steps: Array<{ code: string; label: string; order: number }>
    current_step_index: number
  } | null>(null)

  // Data for dropdowns in edit modal
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [loadingDropdowns, setLoadingDropdowns] = useState(false)

  const loadDropdownData = useCallback(async () => {
    try {
      setLoadingDropdowns(true)
      const [subjectsData, programsData] = await Promise.all([
        subjectService.list(),
        programService.list(),
      ])
      setSubjects(subjectsData)
      setPrograms(programsData)
    } catch (err) {
      console.error('Failed to load dropdown data:', err)
    } finally {
      setLoadingDropdowns(false)
    }
  }, [])

  const loadSyllabus = useCallback(async (syllabusId: number) => {
    try {
      const data = await syllabusService.getById(syllabusId)
      setSyllabus(data)
      setError(null)

      // Load workflow info if user is not STUDENT and syllabus has version
      if (data && data.current_version_id && !state.roles.includes('STUDENT')) {
        try {
          const workflow = await syllabusService.getVersionWorkflow(
            syllabusId,
            data.current_version_id
          )
          setWorkflowInfo(workflow)
        } catch (err) {
          // 403 means student - ignore, otherwise just don't show workflow
          if (err instanceof Error && err.message.includes('403')) {
            setWorkflowInfo(null)
          } else {
            // Log error but don't show workflow on failure
            console.warn('Failed to load workflow info:', err)
            setWorkflowInfo(null)
          }
        }
      } else {
        setWorkflowInfo(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load syllabus')
    } finally {
      setLoading(false)
    }
  }, [state.roles])

  useEffect(() => {
    if (id) {
      const syllabusId = parseInt(id, 10)
      if (!isNaN(syllabusId)) {
        void loadSyllabus(syllabusId)
      }
    }
  }, [id, loadSyllabus])

  useEffect(() => {
    if (isEditModalOpen) {
      void loadDropdownData()
    }
  }, [isEditModalOpen, loadDropdownData])

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    formState: { errors: editErrors },
    reset: resetEditForm,
  } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: syllabus ? {
      subject_id: syllabus.subject_id,
      program_id: syllabus.program_id,
      // owner_lecturer_id is not in EditFormData schema - it cannot be changed
    } : undefined,
  })

  useEffect(() => {
    if (syllabus && isEditModalOpen) {
      resetEditForm({
        subject_id: syllabus.subject_id,
        program_id: syllabus.program_id,
      })
    }
  }, [syllabus, isEditModalOpen, resetEditForm])

  const handleEdit = async (data: EditFormData) => {
    if (!id) return
    setUpdating(true)
    setError(null)
    try {
      const editId = parseInt(id, 10)
      if (isNaN(editId)) {
        setError('Invalid syllabus ID')
        setUpdating(false)
        return
      }
      // Don't send owner_lecturer_id - it cannot be changed
      await syllabusService.update(editId, {
        subject_id: Number(data.subject_id),
        program_id: Number(data.program_id),
      })
      setIsEditModalOpen(false)
      await loadSyllabus(editId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update syllabus')
    } finally {
      setUpdating(false)
    }
  }

  // Create submit handler for form
  const onEditFormSubmit = handleEditSubmit(handleEdit)

  const handleWorkflowAction = async (action: string) => {
    if (!syllabus || !id) return

    try {
      setError(null)
      switch (action) {
        case 'submit': {
          if (!id) return
          const submitId = parseInt(id, 10)
          if (isNaN(submitId)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.submitForReview(submitId)
          // After submit, syllabus becomes read-only
          await loadSyllabus(submitId)
          break
        }
        case 'approve1': {
          if (!id) return
          const approve1Id = parseInt(id, 10)
          if (isNaN(approve1Id)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.hodApprove(approve1Id)
          await loadSyllabus(approve1Id)
          break
        }
        case 'reject1': {
          // Reject requires reason - should use dedicated review page
          // For now, use placeholder reason (this should be replaced with modal)
          if (!id) return
          const reject1Id = parseInt(id, 10)
          if (isNaN(reject1Id)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.hodReject(reject1Id, 'Rejected from detail page')
          await loadSyllabus(reject1Id)
          break
        }
        case 'approve2': {
          if (!id) return
          const approve2Id = parseInt(id, 10)
          if (isNaN(approve2Id)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.aaApprove(approve2Id)
          await loadSyllabus(approve2Id)
          break
        }
        case 'reject2': {
          // Reject requires reason - should use dedicated review page
          // For now, use placeholder reason (this should be replaced with modal)
          if (!id) return
          const reject2Id = parseInt(id, 10)
          if (isNaN(reject2Id)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.aaReject(reject2Id, 'Rejected from detail page')
          await loadSyllabus(reject2Id)
          break
        }
        case 'publish': {
          if (!id) return
          const publishId = parseInt(id, 10)
          if (isNaN(publishId)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.publish(publishId)
          await loadSyllabus(publishId)
          break
        }
        case 'unpublish': {
          if (!id) return
          const unpublishId = parseInt(id, 10)
          if (isNaN(unpublishId)) {
            setError('Invalid syllabus ID')
            return
          }
          await syllabusService.unpublish(unpublishId)
          await loadSyllabus(unpublishId)
          break
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed')
    }
  }

  const isOwner = syllabus?.owner_lecturer_id === state.user?.user_id
  const canEdit = syllabus?.lifecycle_status === WORKFLOW_STATUS.DRAFT &&
    state.roles.includes('LECTURER') &&
    isOwner
  const canSubmit = syllabus?.lifecycle_status === WORKFLOW_STATUS.DRAFT &&
    state.roles.includes('LECTURER') &&
    isOwner
  const canDeleteDraft = syllabus?.lifecycle_status === WORKFLOW_STATUS.DRAFT &&
    !!syllabus?.current_version_id &&
    (state.roles.includes('ADMIN') || (state.roles.includes('LECTURER') && isOwner))
  const canApprove1 = syllabus?.lifecycle_status === 'PENDING_REVIEW' && state.roles.includes('HOD')
  const canApprove2 = syllabus?.lifecycle_status === 'PENDING_APPROVAL' && state.roles.includes('AA')
  const canPublish = syllabus?.lifecycle_status === 'APPROVED' &&
    (state.roles.includes('PRINCIPAL') || state.roles.includes('ADMIN'))
  const canUnpublish = syllabus?.lifecycle_status === 'PUBLISHED' &&
    (state.roles.includes('PRINCIPAL') || state.roles.includes('ADMIN'))

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-4"></div>
          <p className="text-gray-500">Loading syllabus...</p>
        </div>
      </div>
    )
  }

  if (error || !syllabus) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
        {error || 'Syllabus not found'}
      </div>
    )
  }

  const handleDeleteDraft = async () => {
    if (!id || !syllabus.current_version_id) return
    const syllabusId = parseInt(id, 10)
    if (isNaN(syllabusId)) {
      alert('Invalid syllabus ID')
      return
    }

    setDeletingDraft(true)
    setError(null)
    try {
      await syllabusService.deleteDraftVersion(syllabusId, syllabus.current_version_id)
      setIsDeleteDraftModalOpen(false)
      alert('Draft deleted')
      window.location.href = '/app/syllabi'
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete draft'
      if (msg.toLowerCase().includes('required roles') && msg.toLowerCase().includes('lecturer')) {
        alert('Chỉ tài khoản Giảng viên (LECTURER) hoặc Admin mới có thể xóa bản nháp. Vui lòng đăng nhập đúng vai trò hoặc nhờ Admin gán quyền.')
      } else if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('forbidden')) {
        alert("Bạn không có quyền xóa bản nháp này.")
      } else if (msg.toLowerCase().includes('draft')) {
        alert('Chỉ phiên bản DRAFT mới có thể xóa.')
      } else {
        alert(msg)
      }
      setError(msg)
    } finally {
      setDeletingDraft(false)
    }
  }

  const isStudent = state.roles.includes('STUDENT')

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { k: 'Institutional ID', v: syllabus.syllabus_id },
              { k: 'Academic Subject', v: syllabus.subject_name || `ID: ${syllabus.subject_id}` },
              { k: 'Degree Program', v: syllabus.program_name || `ID: ${syllabus.program_id}` },
              { k: 'Author / Curator', v: syllabus.owner_name || `ID: ${syllabus.owner_lecturer_id}` },
              { k: 'Archived Date', v: formatDateTime(syllabus.created_at) },
              { k: 'Version Repository ID', v: syllabus.current_version_id || 'NOT PROVISIONED' },
            ].map((row) => (
              <div key={row.k} className="bg-white border border-secondary-200 rounded p-5 shadow-sm">
                <p className="text-[10px] font-bold text-secondary-400 uppercase tracking-widest leading-none mb-2">{row.k}</p>
                <p className="text-sm font-bold text-primary-950 truncate">{row.v}</p>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'workflow',
      label: 'Workflow',
      content: (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Status</h3>
            <StatusBadge status={syllabus.lifecycle_status} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Workflow Timeline</h3>
            <WorkflowTimeline currentStatus={syllabus.lifecycle_status} />
          </div>
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                // Route exists and provides a quick action to open compare chat.
                window.location.href = `/app/syllabi/${syllabus.syllabus_id}/compare`
              }}
            >
              Compare versions (AI)
            </Button>
          </div>
        </div>
      ),
    },
    {
      id: 'attachments',
      label: 'Attachments',
      content: syllabus.current_version_id ? (
        <div className="card p-6">
          <VersionAttachments
            versionId={syllabus.current_version_id}
            syllabusStatus={syllabus.lifecycle_status}
            syllabusOwnerId={syllabus.owner_lecturer_id}
          />
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <p>No version available. Please create a version first.</p>
        </div>
      ),
    },
  ].filter(tab => !(isStudent && tab.id === 'workflow'))

  return (
    <div className="page-container space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b border-secondary-200 pb-8">
        <div>
          <div className="flex items-center gap-2 mb-2 text-secondary-400">
            <span className="text-[10px] font-bold uppercase tracking-widest">Formal Academic Record</span>
          </div>
          <h1 className="text-2xl font-bold text-primary-900 tracking-tight">
            {syllabus.subject_name || 'Academic Syllabus Record'}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-secondary-500 font-medium">
            <span className="flex items-center gap-2">
              <span className="text-secondary-300 font-bold text-[10px] uppercase">Program</span>
              {syllabus.program_name || 'Institutional'}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-secondary-300 font-bold text-[10px] uppercase">Curator</span>
              {syllabus.owner_name}
            </span>
          </div>
        </div>
        <div className="shrink-0 pt-2">
          <StatusBadge status={syllabus.lifecycle_status} />
        </div>
      </div>

      {workflowInfo && !state.roles.includes('STUDENT') && (
        <div className="bg-white border border-secondary-200 rounded-md p-8 shadow-sm">
          <h2 className="text-xs font-bold text-secondary-400 uppercase tracking-widest mb-6 border-b border-secondary-100 pb-3 flex items-center gap-2">
            Institutional Workflow Progress
          </h2>
          <WorkflowProgressBar
            steps={workflowInfo.steps}
            currentStatus={workflowInfo.current_status}
          />
        </div>
      )}

      <div className="space-y-8">
        {error && (
          <div className="bg-danger-50 border border-danger-100 p-4 rounded flex items-start gap-3 mb-8">
            <div className="flex-1">
              <p className="text-xs font-bold text-danger-600 uppercase tracking-widest">System Exception</p>
              <p className="text-sm text-danger-700 mt-1">{error}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 mb-10 pb-6 border-b border-secondary-100">
          <div className="text-[10px] font-bold text-secondary-300 uppercase tracking-[0.2em] mr-2">Institutional Actions:</div>
          {canEdit && (
            <Button onClick={() => setIsEditModalOpen(true)} variant="outline">
              Modify Draft
            </Button>
          )}
          {canSubmit && (
            <Button onClick={() => handleWorkflowAction('submit')}>
              Submit for Formal Review
            </Button>
          )}
          {canDeleteDraft && (
            <Button variant="danger" size="sm" onClick={() => setIsDeleteDraftModalOpen(true)}>
              Purge Draft
            </Button>
          )}
          {canApprove1 && (
            <>
              <Button onClick={() => handleWorkflowAction('approve1')}> Approve (HoD)</Button>
              <Button variant="danger" size="sm" onClick={() => handleWorkflowAction('reject1')}>Reject (HoD)</Button>
            </>
          )}
          {canApprove2 && (
            <>
              <Button onClick={() => handleWorkflowAction('approve2')}>Approve (AA)</Button>
              <Button variant="danger" size="sm" onClick={() => handleWorkflowAction('reject2')}>Reject (AA)</Button>
            </>
          )}
          {canPublish && (
            <Button onClick={() => handleWorkflowAction('publish')}>Promote to Published</Button>
          )}
          {canUnpublish && (
            <Button variant="danger" size="sm" onClick={() => handleWorkflowAction('unpublish')}>Revoke Publication</Button>
          )}
        </div>

        <div className="bg-white border border-secondary-200 rounded shadow-sm overflow-hidden p-8">
          <Tabs tabs={tabs} defaultTab={defaultTab} />
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Syllabus"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                // Trigger form submit handler directly
                onEditFormSubmit(e as any)
              }}
              disabled={updating}
            >
              {updating ? 'Updating...' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <form id="edit-syllabus-form" onSubmit={onEditFormSubmit} className="space-y-6">
          {loadingDropdowns ? (
            <div className="text-center py-4 text-gray-500">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600 mb-2"></div>
              <p>Loading subjects and programs...</p>
            </div>
          ) : (
            <>
              <Select
                label="Subject"
                options={[
                  { value: '', label: '-- Select Subject --' },
                  ...subjects.map(subject => ({
                    value: subject.id.toString(),
                    label: `${subject.code} - ${subject.name}`,
                  })),
                ]}
                error={editErrors.subject_id?.message}
                {...registerEdit('subject_id')}
              />

              <Select
                label="Program"
                options={[
                  { value: '', label: '-- Select Program --' },
                  ...programs.map(program => ({
                    value: program.id.toString(),
                    label: `${program.code} - ${program.name}`,
                  })),
                ]}
                error={editErrors.program_id?.message}
                {...registerEdit('program_id')}
              />

              {/* Lecturer (Owner) - Read-only display */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Lecturer (Owner)
                </label>
                <div className="px-4 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-700">
                  {state.user ? (
                    <div>
                      <p className="font-medium">{state.user.full_name}</p>
                      <p className="text-sm text-gray-500">ID: {state.user.user_id}</p>
                    </div>
                  ) : (
                    <p className="text-gray-500">Not available</p>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Owner cannot be changed. It is set when the syllabus is created.
                </p>
              </div>
            </>
          )}
        </form>
      </Modal>

      <Modal
        isOpen={isDeleteDraftModalOpen}
        onClose={() => (deletingDraft ? null : setIsDeleteDraftModalOpen(false))}
        title="Delete draft?"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDraftModalOpen(false)}
              disabled={deletingDraft}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteDraft} disabled={deletingDraft}>
              {deletingDraft ? 'Deleting...' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-gray-700">
          This will permanently remove the draft version and its attachments.
        </p>
      </Modal>
    </div>
  )
}
