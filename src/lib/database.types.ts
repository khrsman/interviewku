// Auto-generated TypeScript types for InterviewKu Supabase schema

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          created_at: string
        }
        Insert: {
          id: string
          full_name?: string
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          created_at?: string
        }
      }
      interview_sessions: {
        Row: {
          id: string
          user_id: string
          job_role: string
          category: 'behavioral' | 'technical'
          language: 'id' | 'en'
          status: 'ongoing' | 'completed'
          overall_score: number | null
          ai_summary: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          job_role: string
          category: 'behavioral' | 'technical'
          language: 'id' | 'en'
          status?: 'ongoing' | 'completed'
          overall_score?: number | null
          ai_summary?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          job_role?: string
          category?: 'behavioral' | 'technical'
          language?: 'id' | 'en'
          status?: 'ongoing' | 'completed'
          overall_score?: number | null
          ai_summary?: string | null
          created_at?: string
        }
      }
      session_questions: {
        Row: {
          id: string
          session_id: string
          question_text: string
          order_number: number
        }
        Insert: {
          id?: string
          session_id: string
          question_text: string
          order_number: number
        }
        Update: {
          id?: string
          session_id?: string
          question_text?: string
          order_number?: number
        }
      }
      session_answers: {
        Row: {
          id: string
          session_id: string
          question_id: string
          answer_text: string
          score: number | null
          feedback_strengths: string[] | null
          feedback_improvements: string[] | null
          sample_answer: string | null
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          question_id: string
          answer_text: string
          score?: number | null
          feedback_strengths?: string[] | null
          feedback_improvements?: string[] | null
          sample_answer?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          session_id?: string
          question_id?: string
          answer_text?: string
          score?: number | null
          feedback_strengths?: string[] | null
          feedback_improvements?: string[] | null
          sample_answer?: string | null
          created_at?: string
        }
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}

// ─── Convenience row types ───────────────────────────────────────────────────

export type Profile = Database['public']['Tables']['profiles']['Row']
export type InterviewSession = Database['public']['Tables']['interview_sessions']['Row']
export type SessionQuestion = Database['public']['Tables']['session_questions']['Row']
export type SessionAnswer = Database['public']['Tables']['session_answers']['Row']

// ─── Insert / Update helpers ─────────────────────────────────────────────────

export type InsertInterviewSession = Database['public']['Tables']['interview_sessions']['Insert']
export type InsertSessionQuestion = Database['public']['Tables']['session_questions']['Insert']
export type InsertSessionAnswer = Database['public']['Tables']['session_answers']['Insert']

export type UpdateInterviewSession = Database['public']['Tables']['interview_sessions']['Update']
export type UpdateSessionAnswer = Database['public']['Tables']['session_answers']['Update']

// ─── Joined / extended types used by the frontend ────────────────────────────

export type SessionQuestionWithAnswer = SessionQuestion & {
  answer: SessionAnswer | null
}

export type SessionWithDetails = InterviewSession & {
  questions: SessionQuestionWithAnswer[]
}
