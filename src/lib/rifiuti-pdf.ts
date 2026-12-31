import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'

/**
 * Ricava i giorni di raccolta dal PDF del calendario rifiuti.
 * Il PDF è grafico (date dentro cerchi colorati, festività barrate, raccolte anticipate), quindi
 * lo legge Claude; le raccolte settimanali vengono poi sviluppate e verificate qui dal codice.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
  const d = new Date(s + 'T00:00:00Z')
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}, 'Data inesistente')

const rispostaSchema = z.object({
  leggibile: z.boolean(),
  nome: z.string(),
  periodo_da: isoDate,
  periodo_a: isoDate,
  raccolte: z.array(z.object({
    nome: z.string().min(1),
    colore: z.string(),
    su_richiesta: z.boolean(),
    giorni_settimana: z.array(z.number().int().min(1).max(7)),
    date_elencate: z.array(isoDate),
    date_annullate: z.array(isoDate),
    date_anticipate: z.array(isoDate),
    sospensioni: z.array(z.object({ da: isoDate, a: isoDate })),
  })),
})
type Risposta = z.infer<typeof rispostaSchema>

const S = { type: 'string' } as const
const DATA = { type: 'string', description: 'YYYY-MM-DD' } as const
const DATE = { type: 'array', items: DATA } as const
const oggetto = <P extends Record<string, unknown>>(properties: P) => ({
  type: 'object' as const, properties, required: Object.keys(properties), additionalProperties: false as const,
})

const jsonSchema = oggetto({
  leggibile: { type: 'boolean', description: 'false se il PDF non è un calendario di raccolta rifiuti' },
  nome: { ...S, description: 'Comune e zona, es. "Carpi - De Sanctis"' },
  periodo_da: DATA,
  periodo_a: DATA,
  raccolte: {
    type: 'array',
    items: oggetto({
      nome: { ...S, description: 'Tipo di rifiuto, es. "Organico"' },
      colore: { ...S, description: 'Colore del contenitore, #rrggbb' },
      su_richiesta: { type: 'boolean', description: 'true se il servizio o il contenitore è attivo solo su richiesta' },
      giorni_settimana: { type: 'array', items: { type: 'integer' }, description: '1=lunedì … 7=domenica' },
      date_elencate: { ...DATE, description: 'Date riportate nella griglia del calendario; vuoto se la raccolta è solo settimanale' },
      date_annullate: { ...DATE, description: 'Date barrate o sostituite da un anticipo/posticipo' },
      date_anticipate: { ...DATE, description: 'Date sostitutive (anticipi o posticipi)' },
      sospensioni: { type: 'array', items: oggetto({ da: DATA, a: DATA }) },
    }),
  },
})

const PROMPT = `Questo PDF è il calendario di raccolta rifiuti porta a porta di un comune italiano. Estrai tutte le raccolte.

- Una voce per ogni tipo di rifiuto. Se lo stesso rifiuto passa in più giorni della settimana, una sola voce con più giorni.
- Se per un rifiuto c'è una griglia mese per mese, riporta in date_elencate tutte le date della griglia, colonna per colonna. L'anno si ricava dal periodo di validità.
- Se il rifiuto compare solo nel programma settimanale, lascia date_elencate vuoto e compila giorni_settimana.
- Le date barrate vanno in date_annullate. Le date sostitutive, comprese quelle indicate nelle note sulle festività, vanno in date_anticipate. Applica le note a ogni rifiuto che citano, anche a quelli solo settimanali.
- I periodi in cui un servizio non è attivo vanno in sospensioni.
- periodo_da e periodo_a sono il primo e l'ultimo giorno di validità del calendario.`

export type CalendarioRifiuti = {
  nome: string
  periodoDa: string
  periodoA: string
  categorie: { nome: string; colore: string; attiva: boolean; date: string[] }[]
  avvisi: string[]
}

/** Errore con messaggio mostrabile all'utente */
export class PdfRifiutiError extends Error {}

export async function leggiCalendarioRifiuti(pdf: Buffer): Promise<CalendarioRifiuti> {
  // Su Vercel la chiave è salvata come AI_Pam
  const apiKey = [process.env.ANTHROPIC_API_KEY, process.env.AI_Pam].map((k) => k?.trim()).find((k) => k?.startsWith('sk-ant-'))
  if (!apiKey) throw new PdfRifiutiError('Chiave Anthropic non configurata (ANTHROPIC_API_KEY o AI_Pam)')
  const client = new Anthropic({ apiKey, timeout: 110_000, maxRetries: 0 })

  const res = await client.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: jsonSchema } },
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') } },
        { type: 'text', text: PROMPT },
      ],
    }],
  })
  if (res.stop_reason !== 'end_turn') {
    throw new PdfRifiutiError(`Lettura del PDF non riuscita (${res.stop_reason}), riprova`)
  }

  const testo = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
  let json: unknown
  try { json = JSON.parse(testo) } catch { throw new PdfRifiutiError('Lettura del PDF non riuscita, riprova') }
  const parsed = rispostaSchema.safeParse(json)
  if (!parsed.success) {
    console.error('Calendario rifiuti: risposta non valida', parsed.error.issues)
    throw new PdfRifiutiError('Lettura del PDF non riuscita, riprova')
  }
  return sviluppa(parsed.data)
}

const GIORNO_MS = 86_400_000
const it = (iso: string) => iso.split('-').reverse().join('/')

/** Trasforma regole settimanali ed eccezioni in un elenco di date, segnalando le incongruenze */
export function sviluppa(r: Risposta): CalendarioRifiuti {
  if (!r.leggibile) throw new PdfRifiutiError('Il PDF non sembra un calendario di raccolta rifiuti')
  const da = Date.parse(r.periodo_da)
  const a = Date.parse(r.periodo_a)
  if (a < da || a - da > 800 * GIORNO_MS) throw new PdfRifiutiError('Periodo di validità del calendario non riconosciuto')

  const avvisi: string[] = []
  const categorie = r.raccolte.map((c, i) => {
    const giornoSett = (iso: string) => new Date(iso).getUTCDay() || 7
    const date = new Set(c.date_elencate)

    if (date.size === 0) {
      for (let t = da; t <= a; t += GIORNO_MS) {
        const iso = new Date(t).toISOString().slice(0, 10)
        if (c.giorni_settimana.includes(giornoSett(iso))) date.add(iso)
      }
    } else if (c.giorni_settimana.length) {
      // Una data letta male cade quasi sempre nel giorno della settimana sbagliato
      for (const d of date) {
        if (!c.giorni_settimana.includes(giornoSett(d)) && !c.date_anticipate.includes(d)) {
          avvisi.push(`${c.nome}: il ${it(d)} non cade nel giorno di raccolta previsto, da verificare`)
        }
      }
    }

    for (const s of c.sospensioni) for (const d of date) if (d >= s.da && d <= s.a) date.delete(d)
    for (const d of c.date_annullate) date.delete(d)
    for (const d of c.date_anticipate) date.add(d)
    for (const d of date) {
      if (d < r.periodo_da || d > r.periodo_a) {
        date.delete(d)
        avvisi.push(`${c.nome}: il ${it(d)} è fuori dal periodo del calendario ed è stato scartato`)
      }
    }
    if (date.size === 0) avvisi.push(`${c.nome}: nessuna data trovata`)
    if (c.su_richiesta) avvisi.push(`${c.nome}: servizio su richiesta, disattivato. Attivalo se lo usi`)

    return {
      nome: c.nome.slice(0, 100),
      colore: /^#[0-9a-f]{6}$/i.test(c.colore) ? c.colore : coloreDefault(i),
      attiva: !c.su_richiesta,
      date: [...date].sort(),
    }
  })
  if (!categorie.some((c) => c.date.length)) throw new PdfRifiutiError('Nessun giorno di raccolta trovato nel PDF')

  return { nome: r.nome.slice(0, 200) || 'Rifiuti', periodoDa: r.periodo_da, periodoA: r.periodo_a, categorie, avvisi }
}

function coloreDefault(i: number) {
  return ['#92400e', '#16a34a', '#2563eb', '#374151', '#eab308', '#ea580c'][i % 6]
}
