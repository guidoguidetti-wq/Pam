import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { del, put } from '@vercel/blob'
import { prisma } from '@/lib/prisma'
import { leggiCalendarioRifiuti, PdfRifiutiError } from '@/lib/rifiuti-pdf'
import { includeCategorie } from '@/lib/scadenze'

export const maxDuration = 120

// Vercel rifiuta le richieste oltre 4,5 MB
const MAX_BYTES = 4 * 1024 * 1024

/** Crea uno scadenziario rifiuti dal PDF del calendario (multipart, campo `file`) */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'File PDF mancante' }, { status: 422 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'PDF troppo grande (massimo 4 MB)' }, { status: 422 })
  const buffer = Buffer.from(await file.arrayBuffer())
  if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return NextResponse.json({ error: 'Il file non è un PDF' }, { status: 422 })
  }

  let blob: { url: string; pathname: string } | null = null
  try {
    const cal = await leggiCalendarioRifiuti(buffer)

    // Il nuovo calendario eredita le impostazioni email dal precedente, o i destinatari dei promemoria
    const [precedente, promemoria] = await Promise.all([
      prisma.scadenziario.findFirst({ where: { tipo: 'RIFIUTI' }, orderBy: { id: 'desc' } }),
      prisma.impostazioniEmailReminder.findUnique({ where: { id: 1 } }),
    ])
    const destinatari = precedente?.destinatari ?? promemoria?.destinatari ?? ''

    blob = await put(`scadenze/${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`, buffer, {
      access: 'public',
      contentType: 'application/pdf',
    })

    const creato = await prisma.scadenziario.create({
      data: {
        tipo: 'RIFIUTI',
        nome: cal.nome,
        periodoDa: new Date(cal.periodoDa),
        periodoA: new Date(cal.periodoA),
        avvisi: cal.avvisi.join('\n') || null,
        fileNome: file.name.slice(0, 500),
        fileUrl: blob.url,
        fileKey: blob.pathname,
        emailAttiva: precedente ? precedente.emailAttiva : !!destinatari,
        oraInvio: precedente?.oraInvio ?? 18,
        destinatari,
        categorie: {
          create: cal.categorie.map((c, i) => ({
            nome: c.nome,
            colore: c.colore,
            attiva: c.attiva,
            ordine: i,
            scadenze: { create: c.date.map((d) => ({ data: new Date(d) })) },
          })),
        },
      },
      include: includeCategorie,
    })
    return NextResponse.json(creato, { status: 201 })
  } catch (err) {
    if (blob) await del(blob.url).catch(console.error)
    if (err instanceof PdfRifiutiError) return NextResponse.json({ error: err.message }, { status: 422 })
    console.error(err)
    return NextResponse.json({ error: 'Errore durante la lettura del PDF' }, { status: 500 })
  }
}
