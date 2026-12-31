import { NextRequest, NextResponse } from 'next/server'
import { inviaEmailReminder } from '@/lib/email-reminder'
import { inviaEmailScadenze } from '@/lib/scadenze'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Chiamato ogni ora dai cron di Vercel (vercel.json: un cron giornaliero per ogni ora, unico modo
 * di avere una cadenza oraria col piano Hobby) e, come riserva, da GitHub Actions.
 * Decide l'app cosa inviare in base agli orari impostati; le chiamate doppie sono innocue.
 * Protetto da header `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })
  }

  // Indipendenti: un errore su una non blocca l'altra
  const [promemoria, scadenze] = await Promise.allSettled([inviaEmailReminder(), inviaEmailScadenze()])
  for (const r of [promemoria, scadenze]) if (r.status === 'rejected') console.error(r.reason)

  const errore =
    promemoria.status === 'rejected' || scadenze.status === 'rejected' || scadenze.value.some((e) => !e.inviato)
  // Il log di GitHub Actions è pubblico: niente indirizzi email nella risposta
  return NextResponse.json(
    {
      promemoria: promemoria.status === 'fulfilled'
        ? { inviato: promemoria.value.inviato, ...('motivo' in promemoria.value && { motivo: promemoria.value.motivo }) }
        : { error: 'Invio fallito' },
      scadenze: scadenze.status === 'fulfilled' ? scadenze.value : { error: 'Invio fallito' },
    },
    { status: errore ? 500 : 200 },
  )
}
