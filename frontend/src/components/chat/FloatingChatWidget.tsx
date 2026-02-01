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
      text: 'Hi! I’m SMD AI Assistant (using LiquidAI). How can I help?',
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Compare mode state
  const [syllabusIdFrom, setSyllabusIdFrom] = useState<number | null>(null)
  const [syllabusIdTo, setSyllabusIdTo] = useState<number | null>(null)
  const [versionsFrom, setVersionsFrom] = useState<SyllabusVersionRow[]>([])
  const [versionsTo, setVersionsTo] = useState<SyllabusVersionRow[]>([])
  const [versionsFromLoading, setVersionsFromLoading] = useState(false)
  const [versionsToLoading, setVersionsToLoading] = useState(false)
  const [fromVersionId, setFromVersionId] = useState<number | null>(null)
  const [toVersionId, setToVersionId] = useState<number | null>(null)
  const [compareLoading, setCompareLoading] = useState(false)

  const listRef = useRef<HTMLDivElement | null>(null)
  const canSend = useMemo(() => input.trim().length > 0 && !sending, [input, sending])

  useEffect(() => {
    if (!open) return
    requestAnimationFrame(() => {
      const el = listRef.current
      if (!el) return
      el.scrollTop = el.scrollHeight
    })
  }, [open, messages.length])

  useEffect(() => {
    const inferred = parseSyllabusIdFromPath(location.pathname)
    if (!inferred) return
    setSyllabusIdFrom((prev) => prev ?? inferred)
    setSyllabusIdTo((prev) => prev ?? inferred)
  }, [location.pathname])

  useEffect(() => {
    const handler = (evt: Event) => {
      const e = evt as CustomEvent<{
        syllabusId?: number
        fromVersionId?: number
        toVersionId?: number
      }>
      setOpen(true)
      setMode('compare')
      if (typeof e.detail?.syllabusId === 'number') {
        setSyllabusIdFrom(e.detail.syllabusId)
        setSyllabusIdTo(e.detail.syllabusId)
      }
      if (typeof e.detail?.fromVersionId === 'number') setFromVersionId(e.detail.fromVersionId)
      if (typeof e.detail?.toVersionId === 'number') setToVersionId(e.detail.toVersionId)
    }
    window.addEventListener('smd:open-compare', handler as EventListener)
    return () => window.removeEventListener('smd:open-compare', handler as EventListener)
  }, [])

  const loadVersionsFrom = async (id: number) => {
    setVersionsFromLoading(true)
    try {
      const rows = await syllabusService.getVersions(id)
      const sorted = [...rows].sort((a, b) => (a.version_no || 0) - (b.version_no || 0))
      setVersionsFrom(sorted)
      if (sorted.length > 0 && !fromVersionId) setFromVersionId(sorted[0].version_id)
    } catch (e) {
      setVersionsFrom([])
    } finally {
      setVersionsFromLoading(false)
    }
  }

  const loadVersionsTo = async (id: number) => {
    setVersionsToLoading(true)
    try {
      const rows = await syllabusService.getVersions(id)
      const sorted = [...rows].sort((a, b) => (a.version_no || 0) - (b.version_no || 0))
      setVersionsTo(sorted)
      if (sorted.length > 0 && !toVersionId) setToVersionId(sorted[sorted.length - 1].version_id)
    } catch (e) {
      setVersionsTo([])
    } finally {
      setVersionsToLoading(false)
    }
  }

  useEffect(() => {
    if (!open || mode !== 'compare') return
    if (syllabusIdFrom) void loadVersionsFrom(syllabusIdFrom)
  }, [open, mode, syllabusIdFrom])

  useEffect(() => {
    if (!open || mode !== 'compare') return
    if (syllabusIdTo) void loadVersionsTo(syllabusIdTo)
  }, [open, mode, syllabusIdTo])

  const send = async () => {
    const text = input.trim()
    if (!text || sending) return
    setError(null)
    setSending(true)
    setInput('')
    const userMsg: UiMessage = { id: `${Date.now()}-u`, role: 'user', text }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    try {
      const reply = await chatbotService.sendChat(toHistory(nextMessages))
      const assistantMsg: UiMessage = { id: `${Date.now()}-a`, role: 'assistant', text: reply || '(empty response)' }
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
    if (!syllabusIdFrom) { setError('Select a “From” syllabus ID.'); return }
    if (!syllabusIdTo) { setError('Select a “To” syllabus ID.'); return }
    if (!fromVersionId || !toVersionId) { setError('Select both versions.'); return }

    const fromV = versionsFrom.find((v) => v.version_id === fromVersionId) || null
    const toV = versionsTo.find((v) => v.version_id === toVersionId) || null
    if (syllabusIdFrom === syllabusIdTo && fromV && toV) {
      if ((fromV.version_no || 0) >= (toV.version_no || 0)) {
        setError('“From” version must be older than “To” version for same syllabus ID.')
        return
      }
    }

    setCompareLoading(true)
    try {
      const result = await aiCompareService.compareVersions({ fromVersionId, toVersionId })
      const header = `AI Comparison Report\n- From: Syllabus #${syllabusIdFrom} v${fromV?.version_no ?? '?'}\n- To: Syllabus #${syllabusIdTo} v${toV?.version_no ?? '?'}\n\n`
      const assistantMsg: UiMessage = { id: `${Date.now()}-diff`, role: 'assistant', text: header + (result.diff_text || '') }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to compare')
    } finally { setCompareLoading(false) }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-primary-600 text-white shadow-xl hover:bg-primary-700 flex items-center justify-center transition-all hover:scale-105"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8m-8 4h5m-9 7l2.5-2.5H20a2 2 0 002-2V6a2 2 0 00-2-2H4a2 2 0 00-2 2v11a2 2 0 002 2h3.5L8 21z" />
          </svg>
        </button>
      )}

      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-3rem)] rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden flex flex-col h-[600px]">
          <div className="flex items-center justify-between px-4 py-4 bg-gray-50 border-b border-gray-200">
            <div>
              <p className="text-sm font-bold text-gray-900">SMD AI Assistant (LiquidAI)</p>
              <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">
                {mode === 'chat' ? 'Intelligent Help' : 'Version Comparison'}
              </p>
            </div>
            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 p-1">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="px-3 py-3 border-b border-gray-100 bg-white">
            <div className="flex p-1 bg-gray-100 rounded-xl gap-1">
              <button
                onClick={() => setMode('chat')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${mode === 'chat' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
              >
                Chat
              </button>
              <button
                onClick={() => setMode('compare')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${mode === 'compare' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
              >
                Compare
              </button>
            </div>

            {mode === 'compare' && (
              <div className="mt-3 space-y-3 p-2 bg-primary-50/30 rounded-xl border border-primary-100">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-primary-700 uppercase">From Syllabus ID</label>
                    <input
                      type="number"
                      value={syllabusIdFrom || ''}
                      onChange={(e) => setSyllabusIdFrom(Number(e.target.value) || null)}
                      className="w-full rounded-lg border-gray-200 text-sm py-1.5 focus:ring-primary-500"
                      placeholder="ID 1"
                    />
                    <select
                      value={fromVersionId || ''}
                      onChange={(e) => setFromVersionId(Number(e.target.value))}
                      className="w-full mt-1 rounded-lg border-gray-200 text-xs py-1.5 bg-white"
                      disabled={versionsFromLoading || versionsFrom.length === 0}
                    >
                      <option value="">Select version</option>
                      {versionsFrom.map(v => (
                        <option key={v.version_id} value={v.version_id}>v{v.version_no} ({v.workflow_status})</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-primary-700 uppercase">To Syllabus ID</label>
                    <input
                      type="number"
                      value={syllabusIdTo || ''}
                      onChange={(e) => setSyllabusIdTo(Number(e.target.value) || null)}
                      className="w-full rounded-lg border-gray-200 text-sm py-1.5 focus:ring-primary-500"
                      placeholder="ID 2"
                    />
                    <select
                      value={toVersionId || ''}
                      onChange={(e) => setToVersionId(Number(e.target.value))}
                      className="w-full mt-1 rounded-lg border-gray-200 text-xs py-1.5 bg-white"
                      disabled={versionsToLoading || versionsTo.length === 0}
                    >
                      <option value="">Select version</option>
                      {versionsTo.map(v => (
                        <option key={v.version_id} value={v.version_id}>v{v.version_no} ({v.workflow_status})</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  onClick={compare}
                  disabled={compareLoading}
                  className="w-full py-2 bg-primary-600 text-white rounded-lg text-xs font-bold hover:bg-primary-700 disabled:opacity-50 shadow-md shadow-primary-200 transition-all active:scale-95"
                >
                  {compareLoading ? 'Analyzing differences...' : 'Generate AI Comparison'}
                </button>
              </div>
            )}
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${m.role === 'user'
                  ? 'bg-primary-600 text-white rounded-tr-none'
                  : 'bg-gray-100 text-gray-800 rounded-tl-none border border-gray-200'
                  }`}>
                  <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                </div>
              </div>
            ))}
            {(sending || compareLoading) && (
              <div className="flex justify-start">
                <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-tl-none px-4 py-2 text-xs text-gray-500 italic animate-pulse">
                  AI is thinking...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mb-4 p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-[11px] font-medium flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
              </svg>
              {error}
            </div>
          )}

          {mode === 'chat' && (
            <div className="p-4 bg-gray-50 border-t border-gray-200">
              <div className="relative">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
                  placeholder="Ask me anything..."
                  className="w-full rounded-2xl border-gray-200 pl-4 pr-12 py-2.5 text-sm shadow-inner focus:ring-primary-500 focus:border-primary-500"
                  disabled={sending}
                />
                <button
                  onClick={send}
                  disabled={!canSend}
                  className="absolute right-2 top-1.5 h-8 w-8 bg-primary-600 text-white rounded-xl flex items-center justify-center transition-all hover:bg-primary-700 disabled:bg-gray-200 disabled:text-gray-400"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}

