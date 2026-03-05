import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { sessionsApi } from '@/lib/api'
import Navbar from '@/components/Navbar'
import { signOut, useAuth } from '@/lib/auth'

const JOB_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Scientist',
  'Machine Learning Engineer',
  'DevOps Engineer',
  'Product Manager',
  'UX Designer',
  'Mobile Developer',
  'QA Engineer',
]

export default function NewSessionPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [jobRole, setJobRole] = useState('')
  const [customRole, setCustomRole] = useState('')
  const [experienceLevel, setExperienceLevel] = useState<'junior' | 'mid' | 'senior'>('mid')
  const [focusArea, setFocusArea] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    const role = jobRole === 'custom' ? customRole.trim() : jobRole
    if (!role) {
      setError('Please select or enter a job role.')
      return
    }

    setLoading(true)
    try {
      const { data } = await sessionsApi.create({
        jobRole: role,
        experienceLevel,
        focusArea: focusArea.trim() || undefined,
      })
      navigate(`/sessions/${data.session.id}`)
    } catch {
      setError('Failed to start interview. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar email={user?.email ?? ''} onSignOut={signOut} />

      <main className="mx-auto max-w-xl px-4 py-10">
        <h1 className="mb-8 text-2xl font-bold">Start New Interview</h1>

        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl bg-gray-900 p-8">
          {error && (
            <div className="rounded-lg bg-red-900/40 px-4 py-3 text-sm text-red-300">{error}</div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Job Role</label>
            <select
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Select a role...</option>
              {JOB_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
              <option value="custom">Other (specify below)</option>
            </select>

            {jobRole === 'custom' && (
              <input
                type="text"
                placeholder="e.g. Site Reliability Engineer"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                className="mt-2 w-full rounded-lg bg-gray-800 px-4 py-3 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Experience Level</label>
            <div className="flex gap-3">
              {(['junior', 'mid', 'senior'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setExperienceLevel(level)}
                  className={`flex-1 rounded-lg py-3 text-sm font-medium capitalize transition ${
                    experienceLevel === level
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Focus Area <span className="text-gray-500">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. React, System Design, Algorithms"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Starting interview...' : 'Start Interview'}
          </button>
        </form>
      </main>
    </div>
  )
}
