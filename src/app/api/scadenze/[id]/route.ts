import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { del } from '@vercel/blob'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { destinatariNonValidi, parseDestinatari } from '@/lib/email'

type Params = { params: Promise<{ id: string }> }
const idSchema = z.coerce.number().int().positive()

const putSchema = z
  .object({
    nome: z.string().trim().min(1, 'Nome obbligatorio').max(200),
    emailAttiva: z.boolean(),
    oraInvio: z.number().int().min(0).max(23),
    destinatari: z.string().trim().max(2000),
  })
  .superRefine((v, ctx) => {
    const errati = destinatariNonValidi(v.destinatari)
    if (errati.length) ctx.addIssue({ code: 'custom', path: ['destinatari'], message: `Indirizzi non validi: ${errati.join(', ')}` })
    if (v.emailAttiva && parseDestinatari(v.destinatari).length === 0) {
      ctx.addIssue({ code: 'custom', path: ['destinatari'], message: 'Inserire almeno un destinatario' })
    }
  })

export async function PUT(req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const id = idSchema.safeParse((await params).id)
  const parsed = putSchema.safeParse(await req.json().catch(() => null))
  if (!id.success || !parsed.success) {
    return NextResponse.json({ error: 'Dati non validi', details: parsed.error?.issues }, { status: 422 })
  }

  try {
    await prisma.scadenziario.update({
      where: { id: id.data },
      data: { ...parsed.data, destinatari: parseDestinatari(parsed.data.destinatari).join('; ') },
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const id = idSchema.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Dati non validi' }, { status: 422 })

  try {
    const s = await prisma.scadenziario.delete({ where: { id: id.data } })
    if (s.fileUrl) await del(s.fileUrl).catch(console.error)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
