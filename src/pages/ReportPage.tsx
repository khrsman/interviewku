import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { sessionsApi, type InterviewSession } from '@/lib/api'
import Navbar from '@/components/Navbar'
import { signOut, useAuth } from '@/lib/auth'

export default function ReportPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [session, setSession] = useState<InterviewSession | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    sessionsApi.get(id).then(({ data }) => {
      if (data.session.status !== 'completed') {
        navigate(`/sessions/${id}`, { replace: true })
        return
      }
      setSession(data.session)
      setLoading(false)
    }).catch(() => {
      navigate('/', { replace: true })
    })
  }, [id, navigate])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-400">Loading report...</div>
    )
  }

  if (!session) return null

  const scoreColor =
    (session.score ?? 0) >= 70
      ? 'text-green-400'
      : (session.score ?? 0) >= 50
      ? 'text-yellow-400'
      : 'text-red-400'

  return (
    <div className="min-h-screen">
      <Navbar email={user?.email ?? ''} onSignOut={signOut} />

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Interview Report</h1>
          <Link to="/" className="text-sm text-indigo-400 hover:underline">
            ← Back to Dashboard
          </Link>
        </div>

        {/* Summary card */}
        <div className="mb-6 rounded-2xl bg-gray-900 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-semibold">{session.job_role}</p>
              <p className="text-sm capitalize text-gray-400">
                {session.experience_level} level
                {session.focus_area && ` · ${session.focus_area}`}
              </p>
              <p className="mt-1 text-xs text-gray-600">
                {new Date(session.created_at).toLocaleString()}
              </p>
            </div>
            {session.score != null && (
              <div className="text-center">
                <p className={`text-5xl font-bold ${scoreColor}`}>{session.score}</p>
                <p className="text-xs text-gray-500">/100</p>
              </div>
            )}
          </div>
        </div>

        {/* Full report */}
        {session.report && (
          <div className="rounded-2xl bg-gray-900 p-6">
            <h2 className="mb-4 text-lg font-semibold">Detailed Feedback</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-300">
              {session.report}
            </p>
          </div>
        )}

        {/* Transcript */}
        <div className="mt-6 rounded-2xl bg-gray-900 p-6">
          <h2 className="mb-4 text-lg font-semibold">Interview Transcript</h2>
          <div className="space-y-4">
            {session.messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                    msg.role === 'user' ? 'bg-indigo-600' : 'bg-gray-800'
                  }`}
                >
                  <p className="mb-1 text-xs font-medium opacity-60">
                    {msg.role === 'user' ? 'You' : 'Interviewer'}
                  </p>
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex gap-4">
          <Link
            to="/sessions/new"
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-center text-sm font-semibold hover:bg-indigo-500"
          >
            Start Another Interview
          </Link>
          <Link
            to="/"
            className="flex-1 rounded-xl bg-gray-800 py-3 text-center text-sm font-semibold hover:bg-gray-700"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
