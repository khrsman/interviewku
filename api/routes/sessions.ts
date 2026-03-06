import { Router, type Response } from 'express'
import { z } from 'zod'
import { requireAuth, type AuthRequest } from '../middleware/auth'
import { supabaseAdmin } from '../lib/supabase'
import {
  generateQuestions,
  generateFeedback,
  generateSummary,
  transcribeAudio,
} from '../services/interviewEngine'

const router = Router()

// All routes require a valid Supabase JWT
router.use(requireAuth)

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/sessions/start
// Generate questions → create session + questions in Supabase
// ─────────────────────────────────────────────────────────────────────────────
router.post('/start', async (req: AuthRequest, res: Response): Promise<void> => {
  const schema = z.object({
    jobRole: z.string().min(1).max(100),
    category: z.enum(['behavioral', 'technical']),
    language: z.enum(['id', 'en']),
    count: z.number().int().min(1).max(20).default(5),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { jobRole, category, language, count } = parsed.data

  try {
    const questions = await generateQuestions({ jobRole, category, language, count })

    console.log("Generated questions:", questions) // Debug log for generated questions
    
    // Create session
    const { data: session, error: sessionErr } = await supabaseAdmin
      .from('interview_sessions')
      .insert({
        user_id: req.user!.id,
        job_role: jobRole,
        category,
        language,
        status: 'ongoing',
      })
      .select()
      .single()

    if (sessionErr || !session) {
      console.log("Failed to create session:", sessionErr) // Debug log for session creation error;
      
      res.status(500).json({ error: 'Failed to create session' })
      return
    }

    // Bulk-insert questions
    const { error: questionsErr } = await supabaseAdmin
      .from('session_questions')
      .insert(
        questions.map((q, i) => ({
          session_id: session.id,
          question_text: q,
          order_number: i + 1,
        }))
      )

    if (questionsErr) {
      // Clean up orphaned session
      await supabaseAdmin.from('interview_sessions').delete().eq('id', session.id)
      res.status(500).json({ error: 'Failed to save questions' })
      return
    }

    res.status(201).json({ sessionId: session.id, questions })
  } catch (err) {
    console.error('POST /start error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/sessions/:sessionId/answer
// Transcribe if audio, generate feedback, save answer to Supabase
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:sessionId/answer', async (req: AuthRequest, res: Response): Promise<void> => {
  const schema = z.object({
    questionId: z.string().uuid(),
    answerText: z.string().max(5000).optional(),
    audioBase64: z.string().optional(),
  }).refine((d) => d.answerText || d.audioBase64, {
    message: 'Either answerText or audioBase64 is required',
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { sessionId } = req.params
  const { questionId, answerText, audioBase64 } = parsed.data

  // Verify session belongs to user and is ongoing
  const { data: session, error: sessionErr } = await supabaseAdmin
    .from('interview_sessions')
    .select('id, job_role, language, status, user_id')
    .eq('id', sessionId)
    .eq('user_id', req.user!.id)
    .single()

  if (sessionErr || !session) {
    res.status(404).json({ error: 'Session not found' })
    return
  }
  if (session.status !== 'ongoing') {
    res.status(400).json({ error: 'Session is already completed' })
    return
  }

  // Verify question belongs to session
  const { data: question, error: questionErr } = await supabaseAdmin
    .from('session_questions')
    .select('id, question_text')
    .eq('id', questionId)
    .eq('session_id', sessionId)
    .single()

  if (questionErr || !question) {
    res.status(404).json({ error: 'Question not found' })
    return
  }

  try {
    // Transcribe audio if provided
    let finalAnswer = answerText ?? ''
    if (audioBase64) {
      const audioBuffer = Buffer.from(audioBase64, 'base64')
      finalAnswer = await transcribeAudio(audioBuffer)
    }

    // Generate AI feedback
    const feedback = await generateFeedback({
      question: question.question_text,
      answer: finalAnswer,
      jobRole: session.job_role,
      language: session.language as 'id' | 'en',
    })

    // Save answer with feedback
    const { data: answer, error: saveErr } = await supabaseAdmin
      .from('session_answers')
      .insert({
        session_id: sessionId,
        question_id: questionId,
        answer_text: finalAnswer,
        score: feedback.score,
        feedback_strengths: feedback.strengths,
        feedback_improvements: feedback.improvements,
        sample_answer: feedback.sampleAnswer,
      })
      .select()
      .single()

    if (saveErr) {
      res.status(500).json({ error: 'Failed to save answer' })
      return
    }

    res.json({ answer, feedback })
  } catch (err) {
    console.error(`POST /${sessionId}/answer error:`, err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/sessions/:sessionId/complete
// Generate overall summary, update session status
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:sessionId/complete', async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId } = req.params

  const { data: session, error: sessionErr } = await supabaseAdmin
    .from('interview_sessions')
    .select('id, job_role, language, status, user_id')
    .eq('id', sessionId)
    .eq('user_id', req.user!.id)
    .single()

  if (sessionErr || !session) {
    res.status(404).json({ error: 'Session not found' })
    return
  }
  if (session.status !== 'ongoing') {
    res.status(400).json({ error: 'Session is already completed' })
    return
  }

  try {
    // Fetch all questions + answers for this session
    const { data: questions } = await supabaseAdmin
      .from('session_questions')
      .select('id, question_text, order_number')
      .eq('session_id', sessionId)
      .order('order_number')

    const { data: answers } = await supabaseAdmin
      .from('session_answers')
      .select('question_id, answer_text, score')
      .eq('session_id', sessionId)

    const answerMap = new Map(answers?.map((a) => [a.question_id, a]) ?? [])

    const summaryInput = (questions ?? []).map((q) => {
      const a = answerMap.get(q.id)
      return {
        question: q.question_text,
        answer: a?.answer_text ?? '',
        score: a?.score ?? null,
      }
    })

    const { overallScore, summary } = await generateSummary({
      jobRole: session.job_role,
      answers: summaryInput,
      language: session.language as 'id' | 'en',
    })

    await supabaseAdmin
      .from('interview_sessions')
      .update({ status: 'completed', overall_score: overallScore, ai_summary: summary })
      .eq('id', sessionId)

    res.json({ overallScore, summary })
  } catch (err) {
    console.error(`POST /${sessionId}/complete error:`, err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sessions/:sessionId
// Return full session with questions and answers
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:sessionId', async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId } = req.params

  const { data: session, error: sessionErr } = await supabaseAdmin
    .from('interview_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('user_id', req.user!.id)
    .single()

  if (sessionErr || !session) {
    res.status(404).json({ error: 'Session not found' })
    return
  }

  const { data: questions } = await supabaseAdmin
    .from('session_questions')
    .select('*')
    .eq('session_id', sessionId)
    .order('order_number')

  const { data: answers } = await supabaseAdmin
    .from('session_answers')
    .select('*')
    .eq('session_id', sessionId)

  const answerMap = new Map(answers?.map((a) => [a.question_id, a]) ?? [])

  const questionsWithAnswers = (questions ?? []).map((q) => ({
    ...q,
    answer: answerMap.get(q.id) ?? null,
  }))

  res.json({ session: { ...session, questions: questionsWithAnswers } })
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/sessions
// Return list of user's sessions (no messages/answers, just summaries)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { data, error } = await supabaseAdmin
    .from('interview_sessions')
    .select('id, job_role, category, language, status, overall_score, created_at')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false })

  if (error) {
    res.status(500).json({ error: 'Failed to fetch sessions' })
    return
  }

  res.json({ sessions: data })
})

export default router
