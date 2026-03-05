import axios from 'axios'
import { supabase } from './supabase'

const api = axios.create({
  baseURL: '/api',
})

// Attach Supabase JWT to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

export interface InterviewSession {
  id: string
  user_id: string
  job_role: string
  experience_level: 'junior' | 'mid' | 'senior'
  focus_area: string | null
  status: 'active' | 'completed' | 'abandoned'
  messages: { role: string; content: string }[]
  score: number | null
  report: string | null
  created_at: string
  updated_at: string
}

export const sessionsApi = {
  create: (body: {
    jobRole: string
    experienceLevel: 'junior' | 'mid' | 'senior'
    focusArea?: string
  }) => api.post<{ session: InterviewSession; firstQuestion: string }>('/sessions', body),

  list: () => api.get<{ sessions: Omit<InterviewSession, 'messages' | 'report'>[] }>('/sessions'),

  get: (id: string) => api.get<{ session: InterviewSession }>(`/sessions/${id}`),

  answer: (id: string, answer: string) =>
    api.post<{
      isComplete: boolean
      feedback: string
      nextQuestion?: string
      report?: string
      score?: number
    }>(`/sessions/${id}/answer`, { answer }),

  delete: (id: string) => api.delete(`/sessions/${id}`),
}
