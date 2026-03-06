import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '@/lib/api'
import { supabase } from '@/lib/supabase'
import type { InterviewSession } from '@/lib/database.types'

type SessionSummary = Pick<
  InterviewSession,
  'id' | 'job_role' | 'category' | 'language' | 'status' | 'overall_score' | 'created_at'
>

interface NewSessionForm {
  jobRole: string
  category: 'behavioral' | 'technical'
  language: 'id' | 'en'
  count: 5 | 10
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<NewSessionForm>({
    jobRole: '',
    category: 'behavioral',
    language: 'id',
    count: 5,
  })
  const [starting, setStarting] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    api.get<{ sessions: SessionSummary[] }>('/sessions')
      .then(({ data }) => { setSessions(data.sessions); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  async function handleStart(e: React.FormEvent) {
    e.preventDefault()
    if (!form.jobRole.trim()) { setFormError('Masukkan posisi pekerjaan.'); return }
    setFormError('')
    setStarting(true)
    try {
      const { data } = await api.post<{ sessionId: string }>('/sessions/start', {
        jobRole: form.jobRole.trim(),
        category: form.category,
        language: form.language,
        count: form.count,
      })
      navigate(`/interview/${data.sessionId}`)
    } catch {
      setFormError('Gagal memulai sesi. Coba lagi.')
      setStarting(false)
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen">
      {/* Navbar */}
      <header className="border-b border-gray-800 bg-gray-950">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <span className="text-xl font-bold text-white">InterviewKu</span>
          <button
            onClick={handleSignOut}
            className="rounded-lg bg-gray-800 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700"
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Sesi Interview Saya</h1>
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold hover:bg-indigo-500"
          >
            + Mulai Interview Baru
          </button>
        </div>

        {loading && <p className="text-gray-400">Memuat sesi...</p>}

        {!loading && sessions.length === 0 && (
          <div className="rounded-2xl bg-gray-900 p-12 text-center">
            <p className="text-gray-400">Belum ada sesi. Mulai interview pertama kamu!</p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-4 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold hover:bg-indigo-500"
            >
              Mulai Sekarang
            </button>
          </div>
        )}

        {sessions.length > 0 && (
          <div className="overflow-hidden rounded-2xl bg-gray-900">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800 text-left text-xs uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3">Posisi</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Skor</th>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-b border-gray-800/50 last:border-0">
                    <td className="px-5 py-4 font-medium text-white">{s.job_role}</td>
                    <td className="px-5 py-4 capitalize text-gray-400">{s.category}</td>
                    <td className="px-5 py-4 text-gray-300">
                      {s.overall_score != null ? `${s.overall_score}/100` : '—'}
                    </td>
                    <td className="px-5 py-4 text-gray-400">
                      {new Date(s.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        s.status === 'completed'
                          ? 'bg-green-900/50 text-green-400'
                          : 'bg-yellow-900/50 text-yellow-400'
                      }`}>
                        {s.status === 'completed' ? 'Selesai' : 'Berlangsung'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={s.status === 'completed' ? `/report/${s.id}` : `/interview/${s.id}`}
                        className="text-indigo-400 hover:underline"
                      >
                        Lihat
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* New Session Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl bg-gray-900 p-8 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Mulai Interview Baru</h2>
              <button
                onClick={() => { setShowModal(false); setFormError('') }}
                className="text-gray-500 hover:text-gray-300"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleStart} className="space-y-4">
              {formError && (
                <div className="rounded-lg bg-red-900/40 px-4 py-3 text-sm text-red-300">{formError}</div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-300">Posisi Pekerjaan</label>
                <input
                  type="text"
                  required
                  placeholder="cth. Frontend Developer, Product Manager"
                  value={form.jobRole}
                  onChange={(e) => setForm((f) => ({ ...f, jobRole: e.target.value }))}
                  className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-300">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as NewSessionForm['category'] }))}
                  className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="behavioral">Behavioral</option>
                  <option value="technical">Technical</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-300">Bahasa</label>
                <select
                  value={form.language}
                  onChange={(e) => setForm((f) => ({ ...f, language: e.target.value as NewSessionForm['language'] }))}
                  className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-300">Jumlah Pertanyaan</label>
                <select
                  value={form.count}
                  onChange={(e) => setForm((f) => ({ ...f, count: Number(e.target.value) as 5 | 10 }))}
                  className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={5}>5 pertanyaan</option>
                  <option value={10}>10 pertanyaan</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={starting}
                className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
              >
                {starting ? 'Membuat sesi...' : 'Mulai Interview'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
