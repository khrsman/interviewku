import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '@/lib/api'
import type { SessionWithDetails } from '@/lib/database.types'

type Tab = 'text' | 'voice'

interface FeedbackResult {
  score: number
  strengths: string[]
  improvements: string[]
  sampleAnswer: string
}

export default function InterviewRoom() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()

  const [session, setSession] = useState<SessionWithDetails | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [tab, setTab] = useState<Tab>('text')
  const [answerText, setAnswerText] = useState('')
  const [audioBase64, setAudioBase64] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [recording, setRecording] = useState(false)
  const [feedback, setFeedback] = useState<FeedbackResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  useEffect(() => {
    if (!sessionId) return
    api.get<{ session: SessionWithDetails }>(`/sessions/${sessionId}`)
      .then(({ data }) => {
        setSession(data.session)
        setLoading(false)
      })
      .catch(() => {
        setError('Gagal memuat sesi.')
        setLoading(false)
      })
  }, [sessionId])

  async function startRecording() {
    chunksRef.current = []
    setAudioBase64('')
    setAudioUrl('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      mediaRecorderRef.current = mr
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioUrl(URL.createObjectURL(blob))
        const reader = new FileReader()
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1]
          setAudioBase64(base64)
        }
        reader.readAsDataURL(blob)
        stream.getTracks().forEach((t) => t.stop())
      }
      mr.start()
      setRecording(true)
    } catch {
      setError('Tidak dapat mengakses mikrofon. Periksa izin browser.')
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  async function handleSubmit() {
    if (!session) return
    const question = session.questions[currentIndex]
    if (!question) return
    if (tab === 'text' && !answerText.trim()) return
    if (tab === 'voice' && !audioBase64) return

    setSubmitting(true)
    setError('')
    setFeedback(null)

    try {
      const body: Record<string, string> = { questionId: question.id }
      if (tab === 'text') body.answerText = answerText.trim()
      else body.audioBase64 = audioBase64

      const { data } = await api.post<{ feedback: FeedbackResult }>(`/sessions/${sessionId}/answer`, body)
      setFeedback(data.feedback)
    } catch {
      setError('Gagal mengirim jawaban. Coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleNext() {
    if (!session) return
    setCurrentIndex((i) => i + 1)
    setFeedback(null)
    setAnswerText('')
    setAudioBase64('')
    setAudioUrl('')
    setError('')
  }

  async function handleComplete() {
    setCompleting(true)
    try {
      await api.post(`/sessions/${sessionId}/complete`)
      navigate(`/report/${sessionId}`, { replace: true })
    } catch {
      setError('Gagal menyelesaikan sesi. Coba lagi.')
      setCompleting(false)
    }
  }

  if (loading) return (
    <div className="flex h-screen items-center justify-center text-gray-400">Memuat pertanyaan...</div>
  )
  if (!session || session.questions.length === 0) return (
    <div className="flex h-screen items-center justify-center text-gray-400">Sesi tidak ditemukan.</div>
  )

  const question = session.questions[currentIndex]
  const total = session.questions.length
  const isLast = currentIndex === total - 1

  return (
    <div className="min-h-screen bg-gray-950 px-4 py-8">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-white">{session.job_role}</h1>
            <p className="text-xs capitalize text-gray-500">{session.category} · {session.language.toUpperCase()}</p>
          </div>
          <span className="rounded-full bg-gray-800 px-3 py-1 text-sm font-medium text-gray-300">
            {currentIndex + 1} / {total}
          </span>
        </div>

        {/* Progress bar */}
        <div className="mb-6 h-1.5 w-full rounded-full bg-gray-800">
          <div
            className="h-1.5 rounded-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
          />
        </div>

        {/* Question card */}
        <div className="mb-4 rounded-2xl bg-gray-900 p-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">Pertanyaan</p>
          <p className="text-lg leading-relaxed text-white">{question.question_text}</p>
        </div>

        {/* Answer area — hidden once feedback is shown */}
        {!feedback && (
          <div className="rounded-2xl bg-gray-900 p-6">
            {/* Tabs */}
            <div className="mb-4 flex gap-2">
              {(['text', 'voice'] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => { setTab(t); setError('') }}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                    tab === t ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {t === 'text' ? 'Ketik' : 'Rekam'}
                </button>
              ))}
            </div>

            {tab === 'text' ? (
              <textarea
                rows={5}
                placeholder="Ketik jawaban kamu di sini..."
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                disabled={submitting}
                className="w-full resize-none rounded-xl bg-gray-800 px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
              />
            ) : (
              <div className="space-y-3">
                {!recording ? (
                  <button
                    onClick={startRecording}
                    className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-medium hover:bg-red-500"
                  >
                    <span className="h-2 w-2 rounded-full bg-white" />
                    Mulai Rekam
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="flex animate-pulse items-center gap-2 rounded-xl bg-gray-700 px-5 py-3 text-sm font-medium"
                  >
                    <span className="h-2 w-2 rounded-sm bg-red-400" />
                    Merekam... (klik untuk stop)
                  </button>
                )}
                {audioUrl && <audio controls src={audioUrl} className="w-full rounded-xl" />}
                {!audioBase64 && !recording && (
                  <p className="text-xs text-gray-500">Rekam audio jawaban kamu, lalu kirim.</p>
                )}
              </div>
            )}

            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

            <button
              onClick={handleSubmit}
              disabled={submitting || (tab === 'text' ? !answerText.trim() : !audioBase64)}
              className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? 'Mengirim...' : 'Kirim Jawaban'}
            </button>
          </div>
        )}

        {/* Feedback card */}
        {feedback && (
          <div className="space-y-4 rounded-2xl bg-gray-900 p-6">
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${
                feedback.score >= 70 ? 'bg-green-900/50 text-green-300'
                : feedback.score >= 50 ? 'bg-yellow-900/50 text-yellow-300'
                : 'bg-red-900/50 text-red-300'
              }`}>
                Skor: {feedback.score}/100
              </span>
            </div>

            {feedback.strengths.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-green-400">Kelebihan</p>
                <ul className="space-y-1">
                  {feedback.strengths.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-300">
                      <span className="shrink-0 text-green-400">✓</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {feedback.improvements.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">Perlu Ditingkatkan</p>
                <ul className="space-y-1">
                  {feedback.improvements.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-300">
                      <span className="shrink-0 text-amber-400">→</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {feedback.sampleAnswer && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">Contoh Jawaban Ideal</p>
                <p className="text-sm leading-relaxed text-gray-300">{feedback.sampleAnswer}</p>
              </div>
            )}

            {error && <p className="text-sm text-red-400">{error}</p>}

            {!isLast ? (
              <button
                onClick={handleNext}
                className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold hover:bg-indigo-500"
              >
                Pertanyaan Berikutnya →
              </button>
            ) : (
              <button
                onClick={handleComplete}
                disabled={completing}
                className="w-full rounded-xl bg-green-600 py-3 text-sm font-semibold hover:bg-green-500 disabled:opacity-50"
              >
                {completing ? 'Memproses laporan...' : 'Selesai — Lihat Laporan'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
