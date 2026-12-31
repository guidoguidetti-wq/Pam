import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

const schema = z.object({ categoriaId: z.number().int().positive(), data: z.string().date('Data non valida') })

/** Aggiunge una data a una categoria */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dati non validi', details: parsed.error.issues }, { status: 422 })

  const chiave = { categoriaId: parsed.data.categoriaId, data: new Date(parsed.data.data) }
  try {
    const voce = await prisma.scadenza.upsert({ where: { categoriaId_data: chiave }, create: chiave, update: {} })
    return NextResponse.json(voce, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
