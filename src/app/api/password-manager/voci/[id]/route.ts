import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { voceSchema, eliminaFileVoci } from '@/lib/credenziali'

type Params = { params: Promise<{ id: string }> }

const patchSchema = voceSchema.omit({ id: true })

// Modifica una singola riga di credenziali (utente e password arrivano già cifrati)
export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const { id } = await params
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: 'Id non valido' }, { status: 400 })

  const body = await req.json()
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: 'Dati non validi', details: parsed.error.issues }, { status: 422 })

  try {
    const voce = await prisma.credenzialeVoce.findUnique({ where: { id: parseInt(id) }, select: { id: true } })
    if (!voce) return NextResponse.json({ error: 'Riga non trovata' }, { status: 404 })
    const aggiornata = await prisma.credenzialeVoce.update({
      where: { id: parseInt(id) },
      data: {
        descrizione: parsed.data.descrizione ?? null,
        utente: parsed.data.utente ?? null,
        password: parsed.data.password ?? null,
      },
    })
    return NextResponse.json(aggiornata)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}

// Elimina una singola riga di credenziali (e il suo allegato)
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const { id } = await params
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: 'Id non valido' }, { status: 400 })

  try {
    const voce = await prisma.credenzialeVoce.findUnique({ where: { id: parseInt(id) }, select: { fileUrl: true } })
    if (!voce) return NextResponse.json({ error: 'Riga non trovata' }, { status: 404 })
    await prisma.credenzialeVoce.delete({ where: { id: parseInt(id) } })
    await eliminaFileVoci([voce.fileUrl])
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
