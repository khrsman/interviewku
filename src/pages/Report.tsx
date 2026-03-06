import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '@/lib/api'
import type { SessionWithDetails } from '@/lib/database.types'

export default function Report() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const [session, setSession] = useState<SessionWithDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  useEffect(() => {
    if (!sessionId) return
    api.get<{ session: SessionWithDetails }>(`/sessions/${sessionId}`)
      .then(({ data }) => {
        if (data.session.status !== 'completed') {
          navigate(`/interview/${sessionId}`, { replace: true })
          return
        }
        setSession(data.session)
        setLoading(false)
      })
      .catch(() => navigate('/dashboard', { replace: true }))
  }, [sessionId, navigate])

  if (loading) return (
    <div className="flex h-screen items-center justify-center text-gray-400">Memuat laporan...</div>
  )
  if (!session) return null

  const score = session.overall_score
  const scoreColor = score == null ? 'text-gray-400'
    : score >= 70 ? 'text-green-400'
    : score >= 50 ? 'text-yellow-400'
    : 'text-red-400'

  return (
    <div className="min-h-screen bg-gray-950 px-4 py-8">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">Laporan Interview</h1>
          <Link to="/dashboard" className="text-sm text-indigo-400 hover:underline">
            ← Dashboard
          </Link>
        </div>

        {/* Summary card */}
        <div className="mb-6 rounded-2xl bg-gray-900 p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-lg font-semibold text-white">{session.job_role}</p>
              <p className="mt-1 text-sm capitalize text-gray-400">
                {session.category} · {session.language.toUpperCase()}
              </p>
              <p className="mt-1 text-xs text-gray-600">
                {new Date(session.created_at).toLocaleString('id-ID')}
              </p>
            </div>
            {score != null && (
              <div className="text-center">
                <p className={`text-5xl font-bold ${scoreColor}`}>{score}</p>
                <p className="text-xs text-gray-500">/100</p>
              </div>
            )}
          </div>
          {session.ai_summary && (
            <p className="mt-4 text-sm leading-relaxed text-gray-300">{session.ai_summary}</p>
          )}
        </div>

        {/* Questions accordion */}
        <div className="space-y-3">
          {session.questions.map((q, i) => (
            <div key={q.id} className="overflow-hidden rounded-2xl bg-gray-900">
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <span className="text-sm font-medium text-gray-200">
                  <span className="mr-2 text-gray-500">Q{i + 1}.</span>
                  {q.question_text}
                </span>
                <span className="ml-4 shrink-0 text-xs text-gray-500">
                  {q.answer?.score != null && (
                    <span className={`mr-3 font-bold ${
                      q.answer.score >= 70 ? 'text-green-400'
                      : q.answer.score >= 50 ? 'text-yellow-400'
                      : 'text-red-400'
                    }`}>
                      {q.answer.score}
                    </span>
                  )}
                  {openIndex === i ? '▲' : '▼'}
                </span>
              </button>

              {openIndex === i && (
                <div className="space-y-4 border-t border-gray-800 px-5 py-4">
                  {q.answer ? (
                    <>
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Jawaban Kamu
                        </p>
                        <p className="text-sm leading-relaxed text-gray-300">{q.answer.answer_text}</p>
                      </div>

                      {q.answer.score != null && (
                        <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                          q.answer.score >= 70 ? 'bg-green-900/50 text-green-300'
                          : q.answer.score >= 50 ? 'bg-yellow-900/50 text-yellow-300'
                          : 'bg-red-900/50 text-red-300'
                        }`}>
                          Skor: {q.answer.score}/100
                        </span>
                      )}

                      {q.answer.feedback_strengths && q.answer.feedback_strengths.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-green-400">Kelebihan</p>
                          <ul className="space-y-1">
                            {q.answer.feedback_strengths.map((s, j) => (
                              <li key={j} className="flex gap-2 text-sm text-gray-300">
                                <span className="shrink-0 text-green-400">✓</span> {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {q.answer.feedback_improvements && q.answer.feedback_improvements.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">Area Perbaikan</p>
                          <ul className="space-y-1">
                            {q.answer.feedback_improvements.map((s, j) => (
                              <li key={j} className="flex gap-2 text-sm text-gray-300">
                                <span className="shrink-0 text-amber-400">→</span> {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {q.answer.sample_answer && (
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">Contoh Jawaban Ideal</p>
                          <p className="text-sm leading-relaxed text-gray-300">{q.answer.sample_answer}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-gray-500">Belum dijawab.</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-3">
          <Link
            to="/dashboard"
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-center text-sm font-semibold hover:bg-indigo-500"
          >
            Interview Lagi
          </Link>
          <Link
            to="/dashboard"
            className="flex-1 rounded-xl bg-gray-800 py-3 text-center text-sm font-semibold hover:bg-gray-700"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
