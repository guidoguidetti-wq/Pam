import nodemailer from 'nodemailer'
import { prisma } from '@/lib/prisma'

// ── Destinatari ─────────────────────────────────────────────────────────────

const emailSchemaRe = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/

/** Divide "a@x.it; b@y.it" in un array pulito (accetta anche la virgola come separatore) */
export function parseDestinatari(raw: string): string[] {
  return raw
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function destinatariNonValidi(raw: string): string[] {
  return parseDestinatari(raw).filter((e) => !emailSchemaRe.test(e))
}

// ── Impostazioni (riga singola id = 1) ──────────────────────────────────────

export async function getImpostazioni() {
  return prisma.impostazioniEmailReminder.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  })
}

// ── Contenuto ───────────────────────────────────────────────────────────────

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function nl2br(s: string) {
  return escapeHtml(s).replace(/\r?\n/g, '<br>')
}

async function caricaContenuto() {
  const [reminders, tasks] = await Promise.all([
    prisma.reminder.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.todo.findMany({
      where: {
        stato: { in: ['APERTA', 'IN_CORSO', 'IN_ATTESA'] },
        priorita: { in: ['URGENTE', 'ALTA'] },
      },
      orderBy: [{ priorita: 'asc' }, { scadenza: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      select: { titolo: true, descrizione: true, note: true, priorita: true },
    }),
  ])
  return { reminders, tasks }
}

type Contenuto = Awaited<ReturnType<typeof caricaContenuto>>

function componiEmail({ reminders, tasks }: Contenuto) {
  const urgenti = tasks.filter((t) => t.priorita === 'URGENTE')
  const alte = tasks.filter((t) => t.priorita === 'ALTA')
  const dataStr = new Date().toLocaleString('it-IT', {
    timeZone: 'Europe/Rome',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  const subject = `PAM — Promemoria: ${reminders.length} reminder, ${urgenti.length} task urgenti, ${alte.length} alta priorità`

  // ── testo semplice
  const txt: string[] = [`PAM — Promemoria del ${dataStr}`, '']
  txt.push(`REMINDERS (${reminders.length})`)
  if (reminders.length === 0) txt.push('  Nessun reminder')
  for (const r of reminders) txt.push(`  • ${r.testo.replace(/\r?\n/g, '\n    ')}`)
  txt.push('', '─'.repeat(40))
  for (const [label, lista] of [['TASK URGENTI', urgenti], ['TASK ALTA PRIORITÀ', alte]] as const) {
    txt.push('', `${label} (${lista.length})`)
    if (lista.length === 0) txt.push('  Nessuno')
    for (const t of lista) {
      txt.push(`  • ${t.titolo}`)
      if (t.descrizione?.trim()) txt.push(`    ${t.descrizione.trim().replace(/\r?\n/g, '\n    ')}`)
      if (t.note?.trim()) txt.push(`    ${t.note.trim().replace(/\r?\n/g, '\n    ')}`)
    }
  }

  // ── HTML
  const sezioneTask = (titolo: string, colore: string, lista: typeof tasks) => `
    <h2 style="font-size:16px;color:${colore};margin:24px 0 8px">${titolo} (${lista.length})</h2>
    ${lista.length === 0
      ? '<p style="color:#888;margin:0">Nessuno</p>'
      : `<ul style="padding-left:20px;margin:0">${lista.map((t) => `
          <li style="margin-bottom:8px">
            <strong>${escapeHtml(t.titolo)}</strong>
            ${t.descrizione?.trim() ? `<div style="color:#333;font-size:13px;margin-top:2px">${nl2br(t.descrizione.trim())}</div>` : ''}
            ${t.note?.trim() ? `<div style="color:#555;font-size:13px;margin-top:2px">${nl2br(t.note.trim())}</div>` : ''}
          </li>`).join('')}</ul>`}`

  const html = `<!DOCTYPE html>
<html><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#222;max-width:640px">
  <h1 style="font-size:18px;margin:0 0 4px">PAM — Promemoria</h1>
  <p style="color:#888;margin:0 0 16px">${escapeHtml(dataStr)}</p>
  <h2 style="font-size:16px;color:#b45309;margin:24px 0 8px">Reminders (${reminders.length})</h2>
  ${reminders.length === 0
    ? '<p style="color:#888;margin:0">Nessun reminder</p>'
    : `<ul style="padding-left:20px;margin:0">${reminders.map((r) => `<li style="margin-bottom:6px">${nl2br(r.testo)}</li>`).join('')}</ul>`}
  <hr style="border:none;border-top:1px solid #ccc;margin:24px 0 0">
  ${sezioneTask('Task urgenti', '#b91c1c', urgenti)}
  ${sezioneTask('Task alta priorità', '#c2410c', alte)}
</body></html>`

  return { subject, text: txt.join('\n'), html }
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

export type EsitoInvio =
  | { inviato: true; destinatari: string[]; reminders: number; tasks: number }
  | { inviato: false; motivo: string }

/**
 * Invia l'email di promemoria.
 * @param forza  true = invio manuale ("Invia ora"): ignora intervallo e flag attivo
 */
export async function inviaEmailReminder({ forza = false } = {}): Promise<EsitoInvio> {
  const imp = await getImpostazioni()

  if (!forza) {
    if (!imp.attivo) return { inviato: false, motivo: 'Invio automatico disattivato' }
    if (imp.ultimoInvio) {
      // tolleranza di 5 minuti per non saltare un giro se il cron parte con qualche secondo di anticipo
      const prossimo = imp.ultimoInvio.getTime() + imp.intervalloOre * 3600_000 - 5 * 60_000
      if (Date.now() < prossimo) return { inviato: false, motivo: 'Intervallo non ancora trascorso' }
    }
  }

  const destinatari = parseDestinatari(imp.destinatari)
  if (destinatari.length === 0) return { inviato: false, motivo: 'Nessun destinatario configurato' }

  const contenuto = await caricaContenuto()
  if (!forza && contenuto.reminders.length === 0 && contenuto.tasks.length === 0) {
    return { inviato: false, motivo: 'Nulla da inviare (nessun reminder né task urgente/alta)' }
  }

  const { subject, text, html } = componiEmail(contenuto)
  try {
    await creaTransport().sendMail({
      from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
      to: destinatari.join(', '),
      subject,
      text,
      html,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await prisma.impostazioniEmailReminder.update({
      where: { id: 1 },
      data: { ultimoEsito: `ERRORE ${new Date().toISOString()}: ${msg}`.slice(0, 1000) },
    })
    throw err
  }

  await prisma.impostazioniEmailReminder.update({
    where: { id: 1 },
    data: {
      ultimoInvio: new Date(),
      ultimoEsito: `OK — inviata a ${destinatari.length} destinatari`,
    },
  })

  return {
    inviato: true,
    destinatari,
    reminders: contenuto.reminders.length,
    tasks: contenuto.tasks.length,
  }
}
