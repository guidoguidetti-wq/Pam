import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const NON_CATEGORIZZATO = 'Non categorizzato'
const SENZA_GRUPPO = 'Senza gruppo'

const querySchema = z.object({
  tipo: z.enum(['entrate', 'uscite']).default('uscite'),
  raggruppa: z.enum(['categoria', 'gruppo']).default('categoria'),
  da: z.string().optional(),
  a: z.string().optional(),
  contoId: z.coerce.number().int().positive().optional(),
  enteId: z.coerce.number().int().positive().optional(),
})

/** Totali entrate/uscite raggruppati per categoria ente o per gruppo di categoria */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 })

  const raw = Object.fromEntries(
    Array.from(req.nextUrl.searchParams.entries()).filter(([, v]) => v !== '')
  )
  const parsed = querySchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'Parametri non validi', details: parsed.error.issues }, { status: 422 })
  const { tipo, raggruppa, da, a, contoId, enteId } = parsed.data

  try {
    const where: Record<string, unknown> = { importo: tipo === 'uscite' ? { lt: 0 } : { gt: 0 } }
    if (da || a) {
      where.dataOperazione = {
        ...(da ? { gte: new Date(da) } : {}),
        ...(a ? { lte: new Date(a) } : {}),
      }
    }
    if (contoId) where.contoId = contoId
    if (enteId) where.enteId = enteId

    const [movimenti, categorieEnti] = await Promise.all([
      prisma.movimentoBancario.findMany({
        where,
        select: { importo: true, ente: { select: { categoria: true } } },
      }),
      prisma.enteCategoria.findMany({ select: { categoria: true, gruppo: true, inestratto: true, ingrafico: true } }),
    ])

    const flags = new Map(categorieEnti.map(c => [c.categoria, c]))

    const totali = new Map<string, number>()
    for (const m of movimenti) {
      const categoria = m.ente?.categoria || NON_CATEGORIZZATO
      const flag = flags.get(categoria)
      if (flag && (!flag.inestratto || !flag.ingrafico)) continue
      const chiave = raggruppa === 'gruppo' ? (flag?.gruppo || SENZA_GRUPPO) : categoria
      totali.set(chiave, (totali.get(chiave) ?? 0) + Math.abs(Number(m.importo)))
    }

    const result = Array.from(totali.entries())
      .map(([etichetta, totale]) => ({ etichetta, totale: Math.round(totale * 100) / 100 }))
      .sort((x, y) => y.totale - x.totale)

    return NextResponse.json(result)
  } catch (err) {
    console.error('[conti-banca-grafico]', err)
    return NextResponse.json({ error: 'Errore interno' }, { status: 500 })
  }
}
