require('dotenv').config()
const express = require('express')
const session = require('express-session')
const crypto = require('crypto')
const path = require('path')
const https = require('https')
const { URL } = require('url')

const app = express()
const PORT = process.env.PORT || 3000
const PUBLIC_DIR = path.join(__dirname, 'public')

const LOGIN_PASSWORD = process.env.LOGIN_PASSWORD || ''
const ALLOWED_EMAILS = (process.env.ALLOWED_EMAILS || '')
  .split(',').map(e => e.trim().toLowerCase()).filter(Boolean)

function credentialsValid(email, password) {
  if (!email || !password) return false
  const emailOk = ALLOWED_EMAILS.includes(email.trim().toLowerCase())
  // timing-safe password comparison
  const a = Buffer.from(password)
  const b = Buffer.from(LOGIN_PASSWORD)
  const passOk = a.length === b.length && crypto.timingSafeEqual(a, b)
  return emailOk && passOk
}

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(session({
  secret: process.env.SESSION_SECRET || 'sentinel-dev-secret-change-in-prod',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000
  }
}))

// ── Auth middleware ────────────────────────────────────────────────────────────
function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) return next()
  res.redirect('/access-gate.html')
}

// ── Login ──────────────────────────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { email, password } = req.body

  if (!credentialsValid(email, password)) {
    return res.status(401).json({ success: false, error: 'Invalid email or password.' })
  }

  req.session.authenticated = true
  req.session.user = { email: email.trim().toLowerCase() }
  res.json({ success: true, redirect: '/dashboard.html' })
})

// ── Logout ─────────────────────────────────────────────────────────────────────
app.get('/api/logout', (req, res) => {
  req.session.destroy()
  res.redirect('/')
})

// ── SAM.gov proxy (auth-protected) ────────────────────────────────────────────
app.get('/proxy', (req, res) => {
  const targetUrl = req.query.url
  if (!targetUrl) return res.status(400).json({ error: 'Missing ?url= parameter' })

  let parsed
  try { parsed = new URL(targetUrl) }
  catch { return res.status(400).json({ error: 'Invalid URL' }) }

  if (!parsed.hostname.endsWith('api.sam.gov')) {
    return res.status(403).json({ error: 'Only api.sam.gov requests are allowed' })
  }

  const options = {
    hostname: parsed.hostname,
    path: parsed.pathname + parsed.search,
    method: 'GET',
    headers: { 'Accept': 'application/json', 'User-Agent': 'Sentinel-Federal/1.0' }
  }

  const proxyReq = https.request(options, (proxyRes) => {
    res.status(proxyRes.statusCode).set('Content-Type', 'application/json')
    let body = ''
    proxyRes.on('data', chunk => body += chunk)
    proxyRes.on('end', () => res.send(body))
  })
  proxyReq.on('error', err => res.status(502).json({ error: 'Proxy failed', details: err.message }))
  proxyReq.setTimeout(15000, () => { proxyReq.destroy(); res.status(504).json({ error: 'Timeout' }) })
  proxyReq.end()
})

// ── Health check ───────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

// ── Protected pages ────────────────────────────────────────────────────────────
// system, capabilities, process, about, legal are intentionally PUBLIC
const PROTECTED = [
  'dashboard.html', 'capability-detail.html',
  'access.html', 'access-submitted.html'
]

PROTECTED.forEach(page => {
  app.get('/' + page, requireAuth, (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, page))
  })
})

// ── Public static (index, access-gate, legal, assets) ─────────────────────────
app.use(express.static(PUBLIC_DIR, { index: 'index.html' }))

// ── 404 ────────────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).redirect('/'))

// Local dev: start the server. Vercel imports this file as a module instead.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n  Sentinel Federal  →  http://localhost:${PORT}`)
    console.log(`  Login gate        →  http://localhost:${PORT}/access-gate.html`)
    console.log(`  Authorized users: ${ALLOWED_EMAILS.length} accounts loaded\n`)
  })
}

module.exports = app
