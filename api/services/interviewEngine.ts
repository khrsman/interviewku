import OpenAI from 'openai'
import { Readable } from 'stream'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const LANG = {
  id: 'Bahasa Indonesia',
  en: 'English',
}

// ─── generateQuestions ────────────────────────────────────────────────────────

export async function generateQuestions(params: {
  jobRole: string
  category: 'behavioral' | 'technical'
  language: 'id' | 'en'
  count: number
}): Promise<string[]> {
  const { jobRole, category, language, count } = params
  const lang = LANG[language]

  const prompt = `You are an expert interviewer.
Generate exactly ${count} ${category} interview questions for a ${jobRole} position.
Respond in ${lang}.
Return ONLY a JSON array of strings, no explanation.
Example: ["Question 1", "Question 2"]`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.8,
    response_format: { type: 'json_object' },
  })

  const content = response.choices[0].message.content ?? '{}'
  const parsed = JSON.parse(content) as { questions?: string[] } | string[]

  // Handle both {"questions": [...]} and [...] responses
  const questions = Array.isArray(parsed) ? parsed : (parsed.questions ?? [])

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('Failed to parse questions from OpenAI response')
  }

  return questions.slice(0, count)
}

// ─── generateFeedback ─────────────────────────────────────────────────────────

export interface FeedbackResult {
  score: number
  strengths: string[]
  improvements: string[]
  sampleAnswer: string
}

export async function generateFeedback(params: {
  question: string
  answer: string
  jobRole: string
  language: 'id' | 'en'
}): Promise<FeedbackResult> {
  const { question, answer, jobRole, language } = params
  const lang = LANG[language]

  const prompt = `You are an expert interview coach evaluating a candidate for a ${jobRole} position.
Respond in ${lang}.

Question: ${question}
Candidate's Answer: ${answer}

Evaluate the answer and return a JSON object with:
- "score": integer 0-100
- "strengths": array of 1-3 strength strings
- "improvements": array of 1-3 improvement strings
- "sampleAnswer": a concise ideal answer string

Return ONLY valid JSON, no extra text.`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.4,
    max_tokens: 500,
    response_format: { type: 'json_object' },
  })

  const content = response.choices[0].message.content ?? '{}'
  const result = JSON.parse(content) as {
    score?: number
    strengths?: string[]
    improvements?: string[]
    sampleAnswer?: string
  }

  return {
    score: typeof result.score === 'number' ? Math.min(100, Math.max(0, result.score)) : 50,
    strengths: Array.isArray(result.strengths) ? result.strengths : [],
    improvements: Array.isArray(result.improvements) ? result.improvements : [],
    sampleAnswer: result.sampleAnswer ?? '',
  }
}

// ─── generateSummary ──────────────────────────────────────────────────────────

export interface SummaryResult {
  overallScore: number
  summary: string
}

export async function generateSummary(params: {
  jobRole: string
  answers: { question: string; answer: string; score: number | null }[]
  language: 'id' | 'en'
}): Promise<SummaryResult> {
  const { jobRole, answers, language } = params
  const lang = LANG[language]

  const answersText = answers
    .map((a, i) => `Q${i + 1}: ${a.question}\nA: ${a.answer}\nScore: ${a.score ?? 'N/A'}`)
    .join('\n\n')

  const prompt = `You are an expert interview coach.
Respond in ${lang}.

A candidate just completed an interview for a ${jobRole} position.
Here are their questions, answers, and individual scores:

${answersText}

Provide a JSON object with:
- "overallScore": integer 0-100 (weighted average assessment)
- "summary": 2-4 sentence overall performance summary

Return ONLY valid JSON, no extra text.`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
    max_tokens: 400,
    response_format: { type: 'json_object' },
  })

  const content = response.choices[0].message.content ?? '{}'
  const result = JSON.parse(content) as { overallScore?: number; summary?: string }

  return {
    overallScore: typeof result.overallScore === 'number'
      ? Math.min(100, Math.max(0, result.overallScore))
      : 50,
    summary: result.summary ?? '',
  }
}

// ─── transcribeAudio ──────────────────────────────────────────────────────────

export async function transcribeAudio(audioBuffer: Buffer): Promise<string> {
  // Convert Buffer to a File-like object that OpenAI SDK accepts
  const readable = Readable.from(audioBuffer) as NodeJS.ReadableStream & { name: string }
  readable.name = 'audio.webm'

  const transcription = await openai.audio.transcriptions.create({
    file: readable as Parameters<typeof openai.audio.transcriptions.create>[0]['file'],
    model: 'whisper-1',
  })

  return transcription.text
}
