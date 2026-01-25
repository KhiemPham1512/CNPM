import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { chatbotService, ChatbotHistoryItem } from '../../services/chatbotService'
import { aiCompareService } from '../../services/aiCompareService'
import { syllabusService } from '../../services/syllabusService'

type UiMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
}

type ChatMode = 'chat' | 'compare'

type SyllabusVersionRow = {
  version_id: number
  syllabus_id: number
  academic_year: string
  version_no: number
  workflow_status: string
  submitted_at: string | null
  approved_at: string | null
  published_at: string | null
  created_at: string | null
  created_by: number
}

function toHistory(messages: UiMessage[]): ChatbotHistoryItem[] {
  return messages.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    text: m.text,
  }))
}

function parseSyllabusIdFromPath(pathname: string): number | null {
  // Matches: /app/syllabi/:id, /app/syllabi/:id/edit, /app/syllabi/:id/compare
  const m = pathname.match(/\/app\/syllabi\/(\d+)(?:\/|$)/)
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) ? n : null
}

function friendlyChatError(message: string): string {
  const msg = message || 'Something went wrong.'
  if (msg.includes('Chatbot is not configured') || msg.includes('OPENAI_API_KEY')) {
    return 'AI is unavailable right now (backend is missing OPENAI_API_KEY). Please contact admin.'
  }
  if (msg.includes('Cannot connect to backend')) {
    return msg
  }
  return msg
}

export function FloatingChatWidget() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<ChatMode>('chat')
  const [messages, setMessages] = useState<UiMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I’m SMD AI Assistant. How can I help?',
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Compare mode state
  const [compareLoading, setCompareLoading] = useState(false)
  const [syllabusId, setSyllabusId] = useState<number | null>(null)
  const [versions, setVersions] = useState<SyllabusVersionRow[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [fromVersionId, setFromVersionId] = useState<number | null>(null)
  const [toVersionId, setToVersionId] = useState<number | null>(null)

  const listRef = useRef<HTMLDivElement | null>(null)
  const canSend = useMemo(() => input.trim().length > 0 && !sending, [input, sending])

  useEffect(() => {
    if (!open) return
    // Scroll to bottom when opening or when new messages arrive.
    requestAnimationFrame(() => {
      const el = listRef.current
      if (!el) return
      el.scrollTop = el.scrollHeight
    })
  }, [open, messages.length])

  // Prefill syllabusId from route when opening compare mode (or when navigating)
  useEffect(() => {
    const inferred = parseSyllabusIdFromPath(location.pathname)
    if (!inferred) return
    setSyllabusId((prev) => prev ?? inferred)
  }, [location.pathname])

  // Listen for quick-action events from pages (optional)
  useEffect(() => {
    const handler = (evt: Event) => {
      const e = evt as CustomEvent<{
        syllabusId?: number
        fromVersionId?: number
        toVersionId?: number
      }>
      setOpen(true)
      setMode('compare')
      if (typeof e.detail?.syllabusId === 'number') setSyllabusId(e.detail.syllabusId)
      if (typeof e.detail?.fromVersionId === 'number') setFromVersionId(e.detail.fromVersionId)
      if (typeof e.detail?.toVersionId === 'number') setToVersionId(e.detail.toVersionId)
    }
    window.addEventListener('smd:open-compare', handler as EventListener)
    return () => window.removeEventListener('smd:open-compare', handler as EventListener)
  }, [])

  const loadVersions = async (id: number) => {
    setVersionsLoading(true)
    setError(null)
    try {
      const rows = await syllabusService.getVersions(id)
      const sorted = [...rows].sort((a, b) => (a.version_no || 0) - (b.version_no || 0))
      setVersions(sorted)

      // auto-pick defaults if not chosen
      if (sorted.length >= 2) {
        setFromVersionId((prev) => prev ?? sorted[0].version_id)
        setToVersionId((prev) => prev ?? sorted[sorted.length - 1].version_id)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load versions'
      setError(msg)
      setVersions([])
    } finally {
      setVersionsLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    if (mode !== 'compare') return
    if (!syllabusId) return
    void loadVersions(syllabusId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, syllabusId])

  const send = async () => {
    const text = input.trim()
    if (!text || sending) return

    setError(null)
    setSending(true)
    setInput('')

    const userMsg: UiMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text,
    }

    // optimistic append
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)

    try {
      const reply = await chatbotService.sendChat(toHistory(nextMessages))
      const assistantMsg: UiMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        text: reply || '(empty response)',
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to send message'
      setError(friendlyChatError(msg))
    } finally {
      setSending(false)
    }
  }

  const compare = async () => {
    setError(null)

    if (!syllabusId) {
      setError('Please enter a syllabus ID first.')
      return
    }
    if (!fromVersionId || !toVersionId) {
      setError('Please select both “From” and “To” versions.')
      return
    }
    if (fromVersionId === toVersionId) {
      setError('“From” and “To” versions must be different.')
      return
    }

    const fromV = versions.find((v) => v.version_id === fromVersionId) || null
    const toV = versions.find((v) => v.version_id === toVersionId) || null
    if (fromV && toV) {
      if ((fromV.version_no || 0) >= (toV.version_no || 0)) {
        setError('“From” version must be older than “To” version.')
        return
      }
      if (fromV.workflow_status !== 'PUBLISHED' || toV.workflow_status !== 'PUBLISHED') {
        setError('[MSG04] AI diff is only available for PUBLISHED versions.')
        return
      }
    }

    setCompareLoading(true)
    try {
      const result = await aiCompareService.compareVersions({
        fromVersionId,
        toVersionId,
      })

      const header = `AI Version Diff Report\nSyllabus: ${syllabusId}\nFrom: v${fromV?.version_no ?? fromVersionId} (${fromV?.workflow_status ?? 'UNKNOWN'})\nTo: v${toV?.version_no ?? toVersionId} (${toV?.workflow_status ?? 'UNKNOWN'})\n\n`
      const body = result.diff_text || '(empty diff)'
      const assistantMsg: UiMessage = {
        id: `${Date.now()}-diff`,
        role: 'assistant',
        text: header + body,
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to compare versions'
      setError(msg)
    } finally {
      setCompareLoading(false)
    }
  }

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 h-12 w-12 rounded-full bg-primary-600 text-white shadow-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-400"
          aria-label="Open SMD AI Assistant"
        >
          <span className="sr-only">Open chat</span>
          <svg viewBox="0 0 24 24" className="h-6 w-6 mx-auto" fill="none" stroke="currentColor" strokeWidth="2">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 10h8m-8 4h5m-9 7l2.5-2.5H20a2 2 0 002-2V6a2 2 0 00-2-2H4a2 2 0 00-2 2v11a2 2 0 002 2h3.5L8 21z"
            />
          </svg>
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[360px] max-w-[calc(100vw-3rem)] rounded-xl bg-white shadow-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
            <div>
              <p className="text-sm font-semibold text-gray-900">SMD AI Assistant</p>
              <p className="text-xs text-gray-500">
                {mode === 'chat' ? 'Chat' : 'Compare syllabus versions (AI diff)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-gray-500 hover:text-gray-700"
              aria-label="Close chat"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Mode switch + compare form */}
          <div className="px-4 py-3 border-b border-gray-200 bg-white">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('chat')}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-medium border',
                  mode === 'chat'
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                ].join(' ')}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setMode('compare')}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-medium border',
                  mode === 'compare'
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                ].join(' ')}
              >
                Compare Versions
              </button>
            </div>

            {mode === 'compare' && (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-1 gap-2">
                  <label className="text-xs text-gray-600">
                    Syllabus ID
                    <input
                      value={syllabusId ?? ''}
                      onChange={(e) => {
                        const v = e.target.value.trim()
                        if (!v) {
                          setSyllabusId(null)
                          setVersions([])
                          setFromVersionId(null)
                          setToVersionId(null)
                          return
                        }
                        const n = Number(v)
                        if (Number.isFinite(n)) setSyllabusId(n)
                      }}
                      placeholder="e.g. 1"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                      disabled={compareLoading}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-gray-600">
                    From
                    <select
                      value={fromVersionId ?? ''}
                      onChange={(e) => setFromVersionId(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-2 text-sm bg-white"
                      disabled={versionsLoading || compareLoading || versions.length === 0}
                    >
                      <option value="" disabled>
                        Select
                      </option>
                      {versions.map((v) => (
                        <option key={v.version_id} value={v.version_id}>
                          v{v.version_no} • {v.workflow_status}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs text-gray-600">
                    To
                    <select
                      value={toVersionId ?? ''}
                      onChange={(e) => setToVersionId(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-2 text-sm bg-white"
                      disabled={versionsLoading || compareLoading || versions.length === 0}
                    >
                      <option value="" disabled>
                        Select
                      </option>
                      {versions.map((v) => (
                        <option key={v.version_id} value={v.version_id}>
                          v{v.version_no} • {v.workflow_status}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => syllabusId && void loadVersions(syllabusId)}
                    disabled={!syllabusId || versionsLoading || compareLoading}
                    className={[
                      'px-3 py-2 rounded-lg text-xs font-medium border',
                      !syllabusId || versionsLoading || compareLoading
                        ? 'bg-gray-100 text-gray-400 border-gray-200'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                    ].join(' ')}
                  >
                    {versionsLoading ? 'Loading versions...' : 'Reload versions'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void compare()}
                    disabled={compareLoading || versionsLoading}
                    className={[
                      'px-3 py-2 rounded-lg text-xs font-medium',
                      compareLoading || versionsLoading
                        ? 'bg-gray-200 text-gray-500'
                        : 'bg-primary-600 text-white hover:bg-primary-700',
                    ].join(' ')}
                  >
                    {compareLoading ? 'Comparing...' : 'Compare'}
                  </button>
                </div>

                <p className="text-[11px] text-gray-500">
                  Uses backend <code>/ai/diff</code> (published-only).
                </p>
              </div>
            )}
          </div>

          <div ref={listRef} className="max-h-[420px] h-[420px] overflow-y-auto px-4 py-3 space-y-3 bg-white">
            {messages.map((m) => (
              <div
                key={m.id}
                className={[
                  'flex',
                  m.role === 'user' ? 'justify-end' : 'justify-start',
                ].join(' ')}
              >
                <div
                  className={[
                    'max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap',
                    m.role === 'user'
                      ? 'bg-primary-600 text-white rounded-br-md'
                      : 'bg-gray-100 text-gray-900 rounded-bl-md',
                  ].join(' ')}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {sending && mode === 'chat' && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-700 rounded-2xl rounded-bl-md px-3 py-2 text-sm">
                  Thinking...
                </div>
              </div>
            )}

            {compareLoading && mode === 'compare' && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-700 rounded-2xl rounded-bl-md px-3 py-2 text-sm">
                  Comparing versions...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {mode === 'chat' && (
            <div className="px-3 py-3 border-t border-gray-200 bg-white">
              <div className="flex items-center gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                  placeholder="Type a message..."
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                  disabled={sending}
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={!canSend}
                  className={[
                    'rounded-lg px-3 py-2 text-sm font-medium',
                    canSend ? 'bg-primary-600 text-white hover:bg-primary-700' : 'bg-gray-200 text-gray-500',
                  ].join(' ')}
                >
                  Send
                </button>
              </div>
              <p className="mt-2 text-[11px] text-gray-500">
                Uses backend proxy at <code>/chatbot/chat</code>. No API keys in browser.
              </p>
            </div>
          )}
        </div>
      )}
    </>
  )
}

