import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { inviaEmailReminder } from '@/lib/email-reminder'

export const maxDuration = 30

/** Invio manuale immediato ("Invia ora"), ignora intervallo e flag attivo */
export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  try {
    const esito = await inviaEmailReminder({ forza: true })
    if (!esito.inviato) return NextResponse.json({ error: esito.motivo }, { status: 422 })
    return NextResponse.json(esito)
  } catch (err) {
    console.error(err)
    const msg = err instanceof Error ? err.message : 'Errore interno'
    return NextResponse.json({ error: `Invio fallito: ${msg}` }, { status: 500 })
  }
}
