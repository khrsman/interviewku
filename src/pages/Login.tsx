import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { API_BASE_URL } from '@/lib/api'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Terjadi kesalahan')
        setLoading(false)
        return
      }

      await supabase.auth.setSession(data.session)
      navigate('/dashboard', { replace: true })
    } catch {
      setError('Tidak dapat terhubung ke server')
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-white">InterviewKu</h1>
          <p className="mt-2 text-gray-400">Simulasi wawancara kerja berbasis AI</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-gray-900 p-8">
          <h2 className="text-xl font-semibold">Masuk</h2>

          {error && (
            <div className="rounded-lg bg-red-900/40 px-4 py-3 text-sm text-red-300">{error}</div>
          )}

          <input
            type="email"
            required
            placeholder="Alamat email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Mohon tunggu...' : 'Masuk'}
          </button>

          <p className="text-center text-xs text-gray-500">
            Akun baru akan dibuat otomatis jika belum terdaftar.
          </p>
        </form>
      </div>
    </div>
  )
}
