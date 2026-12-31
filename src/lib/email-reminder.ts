import { prisma } from '@/lib/prisma'
import { escapeHtml, inviaEmail, nl2br, parseDestinatari } from '@/lib/email'
import { giornoRoma, istanteRoma, oraRoma } from '@/lib/ora-roma'

// ── Impostazioni (riga singola id = 1) ──────────────────────────────────────

export async function getImpostazioni() {
  return prisma.impostazioniEmailReminder.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  })
}

// ── Pianificazione ──────────────────────────────────────────────────────────

type Piano = { intervalloOre: number; oraInvio: number }

/**
 * Numero progressivo dell'ultimo slot di invio iniziato prima di `d`.
 * Gli slot sono ancorati all'ora impostata (Europe/Rome) e non all'ultimo invio, così un
 * giro in ritardo non sposta quelli successivi. Sotto le 24 ore: ora, ora+N, ora+2N… ogni giorno.
 */
function slot(d: Date, { intervalloOre, oraInvio }: Piano) {
  const perGiorno = intervalloOre >= 24 ? 1 : Math.ceil(24 / intervalloOre)
  let giorno = giornoRoma(d)
  let ore = oraRoma(d) - oraInvio
  if (ore < 0) { giorno--; ore += 24 }
  return giorno * perGiorno + (perGiorno === 1 ? 0 : Math.floor(ore / intervalloOre))
}

/** Slot da attendere tra due invii (sopra le 24 ore si ragiona a giorni interi) */
const passo = (p: Piano) => Math.max(1, Math.floor(p.intervalloOre / 24))

function dovuto(p: Piano, ultimoInvio: Date | null, ora = new Date()) {
  return !ultimoInvio || slot(ora, p) - slot(ultimoInvio, p) >= passo(p)
}

/** Istante teorico del prossimo invio automatico (null se disattivato) */
export function prossimoInvio(imp: Piano & { attivo: boolean; ultimoInvio: Date | null }): Date | null {
  if (!imp.attivo) return null
  const ora = new Date()
  if (dovuto(imp, imp.ultimoInvio, ora)) return ora
  const n = slot(imp.ultimoInvio!, imp) + passo(imp)
  const perGiorno = imp.intervalloOre >= 24 ? 1 : Math.ceil(24 / imp.intervalloOre)
  return istanteRoma(Math.floor(n / perGiorno), imp.oraInvio + (n % perGiorno) * imp.intervalloOre)
}

// ── Contenuto ───────────────────────────────────────────────────────────────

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

export type EsitoInvio =
  | { inviato: true; destinatari: string[]; reminders: number; tasks: number }
  | { inviato: false; motivo: string }

/**
 * Invia l'email di promemoria.
 * @param forza  true = invio manuale ("Invia ora"): ignora orario, intervallo e flag attivo
 */
export async function inviaEmailReminder({ forza = false } = {}): Promise<EsitoInvio> {
  const imp = await getImpostazioni()

  if (!forza) {
    if (!imp.attivo) return { inviato: false, motivo: 'Invio automatico disattivato' }
    if (!dovuto(imp, imp.ultimoInvio)) return { inviato: false, motivo: 'Orario di invio non ancora raggiunto' }
  }

  const destinatari = parseDestinatari(imp.destinatari)
  if (destinatari.length === 0) return { inviato: false, motivo: 'Nessun destinatario configurato' }

  const contenuto = await caricaContenuto()
  if (!forza && contenuto.reminders.length === 0 && contenuto.tasks.length === 0) {
    return { inviato: false, motivo: 'Nulla da inviare (nessun reminder né task urgente/alta)' }
  }

  const { subject, text, html } = componiEmail(contenuto)

  // Prenota l'invio prima di spedire: due giri contemporanei non mandano due email
  const prenotato = await prisma.impostazioniEmailReminder.updateMany({
    where: { id: 1, ultimoInvio: imp.ultimoInvio },
    data: { ultimoInvio: new Date() },
  })
  if (prenotato.count === 0) return { inviato: false, motivo: 'Invio già in corso' }

  try {
    await inviaEmail({ destinatari, subject, text, html })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await prisma.impostazioniEmailReminder.update({
      where: { id: 1 },
      data: { ultimoInvio: imp.ultimoInvio, ultimoEsito: `ERRORE ${new Date().toISOString()}: ${msg}`.slice(0, 1000) },
    })
    throw err
  }

  await prisma.impostazioniEmailReminder.update({
    where: { id: 1 },
    data: {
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
