import OpenAI from 'openai'
import fs from 'fs'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface InterviewMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface StartSessionOptions {
  jobRole: string
  experienceLevel: 'junior' | 'mid' | 'senior'
  focusArea?: string
}

export async function generateFirstQuestion(
  options: StartSessionOptions
): Promise<string> {
  const systemPrompt = buildSystemPrompt(options)

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: 'Please start the interview with your first question.',
      },
    ],
    temperature: 0.7,
    max_tokens: 300,
  })

  return response.choices[0].message.content ?? 'Tell me about yourself.'
}

export async function generateNextQuestion(
  options: StartSessionOptions,
  history: InterviewMessage[],
  userAnswer: string
): Promise<{ feedback: string; nextQuestion: string; isComplete: boolean }> {
  const systemPrompt = buildSystemPrompt(options)

  const messages: InterviewMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: userAnswer },
  ]

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages,
    temperature: 0.7,
    max_tokens: 600,
  })

  const content = response.choices[0].message.content ?? ''

  // Check if interview should conclude (after ~5 exchanges)
  const userTurns = history.filter((m) => m.role === 'user').length
  const isComplete = userTurns >= 4

  if (isComplete) {
    return { feedback: content, nextQuestion: '', isComplete: true }
  }

  // Split feedback from next question using a simple delimiter
  const parts = content.split(/\n\n(?=Question:|Next question:|Q:)/i)
  const feedback = parts[0]?.trim() ?? content
  const nextQuestion = parts[1]?.replace(/^(Question:|Next question:|Q:)\s*/i, '').trim() ?? ''

  return { feedback, nextQuestion, isComplete: false }
}

export async function generateFinalReport(
  options: StartSessionOptions,
  history: InterviewMessage[]
): Promise<string> {
  const systemPrompt = buildSystemPrompt(options)

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      ...history,
      {
        role: 'user',
        content:
          'Please provide a comprehensive final evaluation of this interview. Include: overall score (0-100), strengths, areas for improvement, and specific recommendations.',
      },
    ],
    temperature: 0.5,
    max_tokens: 800,
  })

  return response.choices[0].message.content ?? 'Interview complete.'
}

export async function transcribeAudio(audioFilePath: string): Promise<string> {
  const audioStream = fs.createReadStream(audioFilePath)

  const transcription = await openai.audio.transcriptions.create({
    file: audioStream,
    model: 'whisper-1',
    language: 'en',
  })

  return transcription.text
}

function buildSystemPrompt(options: StartSessionOptions): string {
  return `You are an expert technical interviewer conducting a job interview for a ${options.experienceLevel}-level ${options.jobRole} position.
${options.focusArea ? `Focus area: ${options.focusArea}.` : ''}

Your responsibilities:
- Ask relevant, progressively challenging questions appropriate for a ${options.experienceLevel} level
- Provide brief, constructive feedback after each answer before asking the next question
- Keep responses concise and professional
- Format your response as: [Brief feedback on previous answer]\n\n[Next question]
- For the first question, skip the feedback part

Interview guidelines:
- Start with a warm-up question, then progress to technical and behavioral questions
- Adapt follow-up questions based on candidate responses
- Maintain a professional but encouraging tone`
}
