import nodemailer from 'nodemailer'

// ── Destinatari ─────────────────────────────────────────────────────────────

const emailRe = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/

/** Divide "a@x.it; b@y.it" in un array pulito (accetta anche la virgola come separatore) */
export function parseDestinatari(raw: string): string[] {
  return raw
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function destinatariNonValidi(raw: string): string[] {
  return parseDestinatari(raw).filter((e) => !emailRe.test(e))
}

// ── HTML ────────────────────────────────────────────────────────────────────

export function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function nl2br(s: string) {
  return escapeHtml(s).replace(/\r?\n/g, '<br>')
}

// ── Invio ───────────────────────────────────────────────────────────────────

function creaTransport() {
  const host = process.env.SMTP_HOST
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!host || !user || !pass) {
    throw new Error('SMTP non configurato: impostare SMTP_HOST, SMTP_USER, SMTP_PASS')
  }
  const port = Number(process.env.SMTP_PORT ?? 587)
  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: { user, pass },
  })
}

export async function inviaEmail(m: { destinatari: string[]; subject: string; text: string; html: string }) {
  await creaTransport().sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: m.destinatari.join(', '),
    subject: m.subject,
    text: m.text,
    html: m.html,
  })
}
