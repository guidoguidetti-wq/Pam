import React from 'react'
import { NextRequest, NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import type { DocumentProps } from '@react-pdf/renderer'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { dataDaGiorno, giornoRoma } from '@/lib/ora-roma'
import { ScadenzeReportDocument } from '@/components/scadenze/ScadenzeReportDocument'

/** PDF delle date visualizzate: categorie attive, da oggi in poi (?passate=1 per includere le precedenti) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const id = z.coerce.number().int().positive().safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Dati non validi' }, { status: 422 })
  const passate = req.nextUrl.searchParams.get('passate') === '1'

  try {
    const s = await prisma.scadenziario.findUnique({
      where: { id: id.data },
      include: {
        categorie: {
          where: { attiva: true },
          orderBy: { ordine: 'asc' },
          include: { scadenze: { where: passate ? {} : { data: { gte: dataDaGiorno(giornoRoma()) } } } },
        },
      },
    })
    if (!s) return NextResponse.json({ error: 'Scadenziario non trovato' }, { status: 404 })

    const voci = s.categorie.flatMap((c) =>
      c.scadenze.map((v) => ({ data: v.data.toISOString().slice(0, 10), nome: c.nome, colore: c.colore })))
    if (voci.length === 0) return NextResponse.json({ error: 'Nessuna data da stampare' }, { status: 422 })

    const buffer = await renderToBuffer(
      React.createElement(ScadenzeReportDocument, { titolo: s.nome, voci }) as React.ReactElement<DocumentProps>)
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="scadenze.pdf"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Errore generazione report' }, { status: 500 })
  }
}
