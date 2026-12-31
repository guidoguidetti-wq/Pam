import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { includeCategorie } from '@/lib/scadenze'

const querySchema = z.object({ tipo: z.string().regex(/^[A-Z_]{1,30}$/) })

/** Scadenziari di un tipo (?tipo=RIFIUTI), dal più recente */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const parsed = querySchema.safeParse({ tipo: req.nextUrl.searchParams.get('tipo') })
  if (!parsed.success) return NextResponse.json({ error: 'Dati non validi', details: parsed.error.issues }, { status: 422 })

  try {
    const lista = await prisma.scadenziario.findMany({
      where: { tipo: parsed.data.tipo },
      orderBy: [{ periodoDa: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
      include: includeCategorie,
    })
    return NextResponse.json(lista)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
