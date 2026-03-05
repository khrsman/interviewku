import { Router, Response } from 'express'
import { z } from 'zod'
import { requireAuth, AuthRequest } from '../middleware/auth'
import { supabase } from '../lib/supabase'
import {
  generateFirstQuestion,
  generateNextQuestion,
  generateFinalReport,
  InterviewMessage,
} from '../services/interviewEngine'

const router = Router()

// All session routes require authentication
router.use(requireAuth)

// POST /api/sessions — create a new interview session
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const schema = z.object({
    jobRole: z.string().min(1).max(100),
    experienceLevel: z.enum(['junior', 'mid', 'senior']),
    focusArea: z.string().max(200).optional(),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { jobRole, experienceLevel, focusArea } = parsed.data

  try {
    const firstQuestion = await generateFirstQuestion({ jobRole, experienceLevel, focusArea })

    const { data: session, error } = await supabase
      .from('interview_sessions')
      .insert({
        user_id: req.userId,
        job_role: jobRole,
        experience_level: experienceLevel,
        focus_area: focusArea ?? null,
        status: 'active',
        messages: [{ role: 'assistant', content: firstQuestion }],
      })
      .select()
      .single()

    if (error) {
      res.status(500).json({ error: 'Failed to create session' })
      return
    }

    res.status(201).json({ session, firstQuestion })
  } catch (err) {
    console.error('Error creating session:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /api/sessions — list user's sessions
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { data, error } = await supabase
    .from('interview_sessions')
    .select('id, job_role, experience_level, status, score, created_at, updated_at')
    .eq('user_id', req.userId)
    .order('created_at', { ascending: false })

  if (error) {
    res.status(500).json({ error: 'Failed to fetch sessions' })
    return
  }

  res.json({ sessions: data })
})

// GET /api/sessions/:id — get a specific session
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { data, error } = await supabase
    .from('interview_sessions')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single()

  if (error || !data) {
    res.status(404).json({ error: 'Session not found' })
    return
  }

  res.json({ session: data })
})

// POST /api/sessions/:id/answer — submit an answer and get next question
router.post('/:id/answer', async (req: AuthRequest, res: Response): Promise<void> => {
  const schema = z.object({
    answer: z.string().min(1).max(5000),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { data: session, error: fetchError } = await supabase
    .from('interview_sessions')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single()

  if (fetchError || !session) {
    res.status(404).json({ error: 'Session not found' })
    return
  }

  if (session.status !== 'active') {
    res.status(400).json({ error: 'Session is not active' })
    return
  }

  try {
    const history: InterviewMessage[] = session.messages ?? []
    const { feedback, nextQuestion, isComplete } = await generateNextQuestion(
      {
        jobRole: session.job_role,
        experienceLevel: session.experience_level,
        focusArea: session.focus_area,
      },
      history,
      parsed.data.answer
    )

    // Append user answer and assistant response to history
    const updatedMessages: InterviewMessage[] = [
      ...history,
      { role: 'user', content: parsed.data.answer },
      {
        role: 'assistant',
        content: isComplete ? feedback : `${feedback}\n\n${nextQuestion}`,
      },
    ]

    if (isComplete) {
      // Generate final report
      const report = await generateFinalReport(
        {
          jobRole: session.job_role,
          experienceLevel: session.experience_level,
          focusArea: session.focus_area,
        },
        updatedMessages
      )

      // Extract score from report using simple regex
      const scoreMatch = report.match(/\b(\d{1,3})\s*(?:\/\s*100|out of 100)/i)
      const score = scoreMatch ? parseInt(scoreMatch[1], 10) : null

      await supabase
        .from('interview_sessions')
        .update({
          messages: updatedMessages,
          status: 'completed',
          score,
          report,
          updated_at: new Date().toISOString(),
        })
        .eq('id', req.params.id)

      res.json({ isComplete: true, feedback, report, score })
      return
    }

    await supabase
      .from('interview_sessions')
      .update({
        messages: updatedMessages,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)

    res.json({ isComplete: false, feedback, nextQuestion })
  } catch (err) {
    console.error('Error processing answer:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// DELETE /api/sessions/:id — delete a session
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { error } = await supabase
    .from('interview_sessions')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId)

  if (error) {
    res.status(500).json({ error: 'Failed to delete session' })
    return
  }

  res.status(204).send()
})

export default router
