import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import sessionRoutes from './routes/sessions'
import authRoutes from './routes/auth'

const app = express()

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}))
app.use(express.json({ limit: '10mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.use('/api/auth', authRoutes)
app.use('/api/sessions', sessionRoutes)

export default app

// Local dev
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3000
  app.listen(PORT, () => {
    console.log(`API server running on http://localhost:${PORT}`)
  })
}
