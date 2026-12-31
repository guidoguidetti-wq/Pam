import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { destinatariNonValidi, parseDestinatari } from '@/lib/email'
import { getImpostazioni, prossimoInvio } from '@/lib/email-reminder'

const schema = z
  .object({
    attivo: z.boolean(),
    intervalloOre: z.number().int().min(1, 'Minimo 1 ora').max(720, 'Massimo 720 ore'),
    oraInvio: z.number().int().min(0).max(23),
    destinatari: z.string().trim().max(2000),
  })
  .superRefine((v, ctx) => {
    const errati = destinatariNonValidi(v.destinatari)
    if (errati.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['destinatari'], message: `Indirizzi non validi: ${errati.join(', ')}` })
    }
    if (v.attivo && parseDestinatari(v.destinatari).length === 0) {
      ctx.addIssue({ code: 'custom', path: ['destinatari'], message: 'Inserire almeno un destinatario' })
    }
  })

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  try {
    const imp = await getImpostazioni()
    return NextResponse.json({ ...imp, prossimoInvio: prossimoInvio(imp), smtpConfigurato: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dati non validi', details: parsed.error.issues }, { status: 422 })
  }

  // Normalizza i destinatari in "a@x.it; b@y.it"
  const data = { ...parsed.data, destinatari: parseDestinatari(parsed.data.destinatari).join('; ') }

  try {
    const imp = await prisma.impostazioniEmailReminder.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    })
    return NextResponse.json(imp)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
