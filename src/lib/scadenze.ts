import { prisma } from '@/lib/prisma'
import { escapeHtml, inviaEmail, parseDestinatari } from '@/lib/email'
import { dataDaGiorno, giornoRoma, oraRoma } from '@/lib/ora-roma'

/** Testi dell'email per tipo di scadenziario: aggiungere qui i prossimi tipi */
const TESTI: Record<string, { oggetto: string; intro: string; nota: string }> = {
  RIFIUTI: { oggetto: 'Rifiuti', intro: 'Raccolta rifiuti di', nota: 'Esponi i contenitori la sera prima.' },
}
const TESTI_DEFAULT = { oggetto: 'Scadenze', intro: 'Scadenze di', nota: '' }

/** Relazioni da includere nelle risposte API */
export const includeCategorie = {
  categorie: {
    orderBy: { ordine: 'asc' },
    include: { scadenze: { orderBy: { data: 'asc' }, select: { id: true, data: true } } },
  },
} as const

type Testata = { id: number; tipo: string; nome: string; destinatari: string }

/** Invia l'email con le categorie attive del giorno indicato */
async function inviaPerData(s: Testata, data: Date, categorie: { nome: string; colore: string }[]) {
  const t = TESTI[s.tipo] ?? TESTI_DEFAULT
  const giorno = data.toLocaleDateString('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const nomi = categorie.map((c) => c.nome)

  await inviaEmail({
    destinatari: parseDestinatari(s.destinatari),
    subject: `PAM — ${t.oggetto} ${giorno}: ${nomi.join(', ')}`,
    text: [`${t.intro} ${giorno}`, s.nome, '', ...nomi.map((n) => `  • ${n}`), '', t.nota].join('\n'),
    html: `<!DOCTYPE html>
<html><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#222;max-width:640px">
  <h1 style="font-size:18px;margin:0 0 4px">${escapeHtml(t.intro)} ${escapeHtml(giorno)}</h1>
  <p style="color:#888;margin:0 0 16px">${escapeHtml(s.nome)}</p>
  ${categorie.map((c) => `<p style="margin:0 0 8px;padding:8px 12px;border-left:6px solid ${escapeHtml(c.colore)};background:#f5f5f5;font-size:16px"><strong>${escapeHtml(c.nome)}</strong></p>`).join('')}
  <p style="color:#555;margin:16px 0 0">${escapeHtml(t.nota)}</p>
</body></html>`,
  })
}

const messaggio = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Chiamata ogni ora dal cron: per ogni scadenziario con email attiva, dall'ora impostata in poi,
 * avvisa delle scadenze di domani. `ultimaDataNotificata` garantisce una sola email per giorno.
 */
export async function inviaEmailScadenze() {
  const domani = dataDaGiorno(giornoRoma() + 1)
  const attivi = await prisma.scadenziario.findMany({
    where: {
      emailAttiva: true,
      oraInvio: { lte: oraRoma() },
      OR: [{ ultimaDataNotificata: null }, { ultimaDataNotificata: { lt: domani } }],
      categorie: { some: { attiva: true, scadenze: { some: { data: domani } } } },
    },
    include: {
      categorie: { where: { attiva: true, scadenze: { some: { data: domani } } }, orderBy: { ordine: 'asc' } },
    },
  })

  const esiti: { id: number; inviato: boolean; errore?: string }[] = []
  for (const s of attivi) {
    if (parseDestinatari(s.destinatari).length === 0) continue

    // Prenota l'invio: due giri contemporanei non mandano due email
    const prenotato = await prisma.scadenziario.updateMany({
      where: { id: s.id, OR: [{ ultimaDataNotificata: null }, { ultimaDataNotificata: { lt: domani } }] },
      data: { ultimaDataNotificata: domani },
    })
    if (prenotato.count === 0) continue

    try {
      await inviaPerData(s, domani, s.categorie)
      await prisma.scadenziario.update({
        where: { id: s.id },
        data: { ultimoInvio: new Date(), ultimoEsito: `OK — ${s.categorie.map((c) => c.nome).join(', ')}` },
      })
      esiti.push({ id: s.id, inviato: true })
    } catch (err) {
      console.error(err)
      // Libera la prenotazione: si riprova al giro successivo
      await prisma.scadenziario.update({
        where: { id: s.id },
        data: { ultimaDataNotificata: s.ultimaDataNotificata, ultimoEsito: `ERRORE: ${messaggio(err)}`.slice(0, 1000) },
      })
      esiti.push({ id: s.id, inviato: false, errore: 'Invio fallito' })
    }
  }
  return esiti
}

/** Invio manuale di prova: usa la prossima data in calendario, senza toccare l'invio automatico */
export async function inviaProva(id: number): Promise<{ data: Date } | { errore: string }> {
  const s = await prisma.scadenziario.findUnique({ where: { id } })
  if (!s) return { errore: 'Scadenziario non trovato' }
  if (parseDestinatari(s.destinatari).length === 0) return { errore: 'Nessun destinatario configurato' }

  const prossima = await prisma.scadenza.findFirst({
    where: { data: { gt: dataDaGiorno(giornoRoma()) }, categoria: { scadenziarioId: id, attiva: true } },
    orderBy: { data: 'asc' },
  })
  if (!prossima) return { errore: 'Nessuna data futura in calendario' }

  const categorie = await prisma.scadenzaCategoria.findMany({
    where: { scadenziarioId: id, attiva: true, scadenze: { some: { data: prossima.data } } },
    orderBy: { ordine: 'asc' },
  })
  await inviaPerData(s, prossima.data, categorie)
  return { data: prossima.data }
}
