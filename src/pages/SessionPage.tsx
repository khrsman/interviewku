import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { sessionsApi, type InterviewSession } from '@/lib/api'
import Navbar from '@/components/Navbar'
import { signOut, useAuth } from '@/lib/auth'

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [session, setSession] = useState<InterviewSession | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!id) return
    sessionsApi.get(id).then(({ data }) => {
      setSession(data.session)
      // Last assistant message is the current question
      const msgs = data.session.messages
      const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant')
      if (lastAssistant) setCurrentQuestion(lastAssistant.content)
      setLoading(false)
    }).catch(() => {
      setError('Session not found.')
      setLoading(false)
    })
  }, [id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [session?.messages, feedback])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!answer.trim() || !id) return

    setSubmitting(true)
    setError('')
    setFeedback('')

    try {
      const { data } = await sessionsApi.answer(id, answer.trim())
      setAnswer('')
      setFeedback(data.feedback)

      if (data.isComplete) {
        navigate(`/sessions/${id}/report`, { replace: true })
        return
      }

      if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion)
      }

      // Refresh session to update message history
      const { data: updated } = await sessionsApi.get(id)
      setSession(updated.session)
    } catch {
      setError('Failed to submit answer. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-400">Loading session...</div>
    )
  }

  if (error && !session) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 text-gray-400">
        <p>{error}</p>
        <button onClick={() => navigate('/')} className="text-indigo-400 hover:underline">
          Back to dashboard
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar email={user?.email ?? ''} onSignOut={signOut} />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6">
        {/* Session header */}
        {session && (
          <div className="mb-4 rounded-xl bg-gray-900 px-5 py-3">
            <p className="text-sm text-gray-400">
              <span className="font-medium text-white">{session.job_role}</span>
              {' · '}
              <span className="capitalize">{session.experience_level}</span>
              {session.focus_area && ` · ${session.focus_area}`}
            </p>
          </div>
        )}

        {/* Message history */}
        <div className="flex-1 space-y-4 overflow-y-auto pb-4">
          {session?.messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-100'
                }`}
              >
                <p className="mb-1 text-xs font-medium opacity-60">
                  {msg.role === 'user' ? 'You' : 'Interviewer'}
                </p>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}

          {feedback && (
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-2xl bg-gray-800 px-4 py-3 text-sm">
                <p className="mb-1 text-xs font-medium text-gray-500">Interviewer</p>
                <p className="whitespace-pre-wrap">{feedback}</p>
                {currentQuestion && (
                  <p className="mt-3 font-medium text-indigo-300">{currentQuestion}</p>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Current question callout (first question) */}
        {session && session.messages.length === 1 && !feedback && (
          <div className="mb-4 rounded-xl border border-indigo-500/30 bg-indigo-950/40 p-4 text-sm text-indigo-200">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Current Question
            </p>
            <p className="whitespace-pre-wrap">{currentQuestion}</p>
          </div>
        )}

        {/* Answer form */}
        {session?.status === 'active' && (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}
            <textarea
              rows={4}
              placeholder="Type your answer here..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={submitting}
              className="w-full resize-none rounded-xl bg-gray-900 px-4 py-3 text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={submitting || !answer.trim()}
              className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? 'Processing...' : 'Submit Answer'}
            </button>
          </form>
        )}

        {session?.status === 'completed' && (
          <div className="rounded-xl bg-green-900/30 p-4 text-center text-sm text-green-300">
            Interview complete.{' '}
            <button
              onClick={() => navigate(`/sessions/${id}/report`)}
              className="font-semibold underline"
            >
              View your report
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
