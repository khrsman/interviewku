import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { sessionsApi, type InterviewSession } from '@/lib/api'
import { signOut, useAuth } from '@/lib/auth'
import Navbar from '@/components/Navbar'

type SessionSummary = Omit<InterviewSession, 'messages' | 'report'>

export default function DashboardPage() {
  const { user } = useAuth()
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    sessionsApi.list().then(({ data }) => {
      setSessions(data.sessions)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  async function handleDelete(id: string) {
    if (!confirm('Delete this session?')) return
    await sessionsApi.delete(id)
    setSessions((prev) => prev.filter((s) => s.id !== id))
  }

  return (
    <div className="min-h-screen">
      <Navbar email={user?.email ?? ''} onSignOut={signOut} />

      <main className="mx-auto max-w-4xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-bold">My Interview Sessions</h1>
          <Link
            to="/sessions/new"
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold hover:bg-indigo-500"
          >
            + New Interview
          </Link>
        </div>

        {loading && <p className="text-gray-400">Loading sessions...</p>}

        {!loading && sessions.length === 0 && (
          <div className="rounded-2xl bg-gray-900 p-12 text-center">
            <p className="text-gray-400">No sessions yet. Start your first interview!</p>
            <Link
              to="/sessions/new"
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold hover:bg-indigo-500"
            >
              Start Interview
            </Link>
          </div>
        )}

        <div className="space-y-4">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between rounded-2xl bg-gray-900 p-5"
            >
              <div>
                <p className="font-semibold">{session.job_role}</p>
                <p className="text-sm text-gray-400 capitalize">
                  {session.experience_level} level
                  {session.score != null && ` · Score: ${session.score}/100`}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  {new Date(session.created_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    session.status === 'completed'
                      ? 'bg-green-900/50 text-green-400'
                      : 'bg-yellow-900/50 text-yellow-400'
                  }`}
                >
                  {session.status}
                </span>

                {session.status === 'active' && (
                  <Link
                    to={`/sessions/${session.id}`}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500"
                  >
                    Continue
                  </Link>
                )}

                {session.status === 'completed' && (
                  <Link
                    to={`/sessions/${session.id}/report`}
                    className="rounded-lg bg-gray-700 px-4 py-2 text-sm hover:bg-gray-600"
                  >
                    View Report
                  </Link>
                )}

                <button
                  onClick={() => handleDelete(session.id)}
                  className="rounded-lg bg-red-900/40 px-3 py-2 text-sm text-red-400 hover:bg-red-900/60"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
