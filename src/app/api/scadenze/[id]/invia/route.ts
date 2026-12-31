import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { inviaProva } from '@/lib/scadenze'

export const maxDuration = 30

/** Email di prova con la prossima data in calendario */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const id = z.coerce.number().int().positive().safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Dati non validi' }, { status: 422 })

  try {
    const esito = await inviaProva(id.data)
    if ('errore' in esito) return NextResponse.json({ error: esito.errore }, { status: 422 })
    return NextResponse.json(esito)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: `Invio fallito: ${err instanceof Error ? err.message : 'errore interno'}` }, { status: 500 })
  }
}
