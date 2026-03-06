import { Router } from 'express'
import { supabaseAdmin } from '../lib/supabase'
import { createClient } from '@supabase/supabase-js'

const router = Router()

const SALT = 'interviewku-2026'

function derivePassword(email: string): string {
  return Buffer.from(`${SALT}:${email}`).toString('base64').slice(0, 32)
}

// POST /api/auth/login — masuk atau daftar hanya dengan email, tanpa konfirmasi
router.post('/login', async (req, res) => {
  const { email } = req.body

  if (!email || typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ error: 'Email tidak valid' })
    return
  }

  const password = derivePassword(email)

  // Coba sign in dulu via client biasa
  const supabaseUrl = process.env.SUPABASE_URL!
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!
  const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: signInData, error: signInErr } = await supabaseClient.auth.signInWithPassword({ email, password })

  if (!signInErr && signInData.session) {
    res.json({ session: signInData.session })
    return
  }

  // Jika belum terdaftar, buat user via admin (tanpa email konfirmasi)
  const { data: newUser, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // langsung dikonfirmasi tanpa kirim email
  })

  if (createErr || !newUser.user) {
    res.status(500).json({ error: createErr?.message ?? 'Gagal membuat akun' })
    return
  }

  // Sign in setelah akun dibuat
  const { data: newSession, error: newSignInErr } = await supabaseClient.auth.signInWithPassword({ email, password })

  if (newSignInErr || !newSession.session) {
    res.status(500).json({ error: newSignInErr?.message ?? 'Gagal masuk setelah pendaftaran' })
    return
  }

  res.json({ session: newSession.session })
})

export default router
