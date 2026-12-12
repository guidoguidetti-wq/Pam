import { NextRequest, NextResponse } from 'next/server'
import { inviaEmailReminder } from '@/lib/email-reminder'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/**
 * Chiamato ogni ora da uno scheduler esterno (GitHub Actions / Vercel Cron).
 * Invia l'email solo se sono trascorse almeno `intervalloOre` ore dall'ultimo invio.
 * Protetto da header `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })
  }

  try {
    const esito = await inviaEmailReminder()
    return NextResponse.json(esito)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Invio fallito' }, { status: 500 })
  }
}
