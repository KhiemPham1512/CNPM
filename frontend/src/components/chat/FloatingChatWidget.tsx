import { useEffect, useMemo, useRef, useState } from 'react'
import { chatbotService, ChatbotHistoryItem } from '../../services/chatbotService'

type UiMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
}

function toHistory(messages: UiMessage[]): ChatbotHistoryItem[] {
  return messages.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    text: m.text,
  }))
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
  const [open, setOpen] = useState(false)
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
              <p className="text-xs text-gray-500">Ask anything about the system</p>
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

            {sending && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-700 rounded-2xl rounded-bl-md px-3 py-2 text-sm">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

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
        </div>
      )}
    </>
  )
}

