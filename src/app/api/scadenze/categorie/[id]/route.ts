import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

const schema = z.object({ attiva: z.boolean() })

/** Attiva o disattiva una categoria (le disattivate sono escluse da elenco ed email) */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const id = z.coerce.number().int().positive().safeParse((await params).id)
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!id.success || !parsed.success) {
    return NextResponse.json({ error: 'Dati non validi', details: parsed.error?.issues }, { status: 422 })
  }

  try {
    await prisma.scadenzaCategoria.update({ where: { id: id.data }, data: parsed.data })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
