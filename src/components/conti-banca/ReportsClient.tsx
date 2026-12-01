'use client'

import { useState, useEffect, useCallback } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FileText, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

type Conto = { id: number; banca: string; numeroConto: string }
type Ente = { id: number; nome: string }
type Riga = { etichetta: string; totale: number }

type Grafico = {
  key: string
  label: string
  tipo: 'entrate' | 'uscite'
  raggruppa: 'categoria' | 'gruppo'
}

const GRAFICI: Grafico[] = [
  { key: 'uscite-categoria', label: 'Uscite per Categoria', tipo: 'uscite', raggruppa: 'categoria' },
  { key: 'uscite-gruppo', label: 'Uscite per Gruppo', tipo: 'uscite', raggruppa: 'gruppo' },
  { key: 'entrate-gruppo', label: 'Entrate per Gruppo', tipo: 'entrate', raggruppa: 'gruppo' },
]

const PDF = [
  { ordinamento: 'data', label: 'Estratto per Data' },
  { ordinamento: 'ente', label: 'Estratto per Ente' },
  { ordinamento: 'categoria', label: 'Estratto per Categoria' },
]

// Stesse chiavi della pagina movimenti: il periodo resta allineato tra le due pagine
const LS_DA = 'pam_cb_da'
const LS_A = 'pam_cb_a'
const LS_GRAFICO = 'pam_cb_report_grafico'

function fmtEur(n: number) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n)
}

function CustomTooltip({ active, payload, colore }: { active?: boolean; payload?: { payload: Riga }[]; colore: string }) {
  if (!active || !payload?.length) return null
  const { etichetta, totale } = payload[0].payload
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-md">
      <div className="font-medium">{etichetta}</div>
      <div className={cn('font-mono', colore)}>{fmtEur(totale)}</div>
    </div>
  )
}

export function ReportsClient() {
  const today = new Date()
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)

  const [da, setDa] = useState(firstDay.toISOString().slice(0, 10))
  const [a, setA] = useState(today.toISOString().slice(0, 10))
  const [contoId, setContoId] = useState('all')
  const [enteId, setEnteId] = useState('all')
  const [conti, setConti] = useState<Conto[]>([])
  const [enti, setEnti] = useState<Ente[]>([])

  const [graficoKey, setGraficoKey] = useState(GRAFICI[0].key)
  const [dati, setDati] = useState<Riga[]>([])
  const [loading, setLoading] = useState(false)

  const grafico = GRAFICI.find(g => g.key === graficoKey) ?? GRAFICI[0]
  const isUscite = grafico.tipo === 'uscite'
  const coloreTesto = isUscite ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400'
  const coloreBarra = isUscite ? '#dc2626' : '#16a34a'

  useEffect(() => {
    fetch('/api/conti-banca/conti').then(r => r.json()).then(setConti).catch(() => null)
    fetch('/api/conti-banca/enti').then(r => r.json()).then(setEnti).catch(() => null)
    try {
      const savedDa = localStorage.getItem(LS_DA)
      const savedA = localStorage.getItem(LS_A)
      const savedGrafico = localStorage.getItem(LS_GRAFICO)
      if (savedDa) setDa(savedDa)
      if (savedA) setA(savedA)
      if (savedGrafico && GRAFICI.some(g => g.key === savedGrafico)) setGraficoKey(savedGrafico)
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(LS_DA, da)
      localStorage.setItem(LS_A, a)
      localStorage.setItem(LS_GRAFICO, graficoKey)
    } catch { /* ignore */ }
  }, [da, a, graficoKey])

  const filtri = useCallback(() => {
    const p = new URLSearchParams({ da, a })
    if (contoId !== 'all') p.set('contoId', contoId)
    if (enteId !== 'all') p.set('enteId', enteId)
    return p
  }, [da, a, contoId, enteId])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const p = filtri()
      p.set('tipo', grafico.tipo)
      p.set('raggruppa', grafico.raggruppa)
      const res = await fetch(`/api/conti-banca/grafico?${p}`)
      if (!res.ok) throw new Error()
      setDati(await res.json())
    } catch {
      toast.error('Errore nel caricamento del grafico')
    } finally {
      setLoading(false)
    }
  }, [filtri, grafico.tipo, grafico.raggruppa])

  useEffect(() => { load() }, [load])

  function pdfUrl(ordinamento: string) {
    const p = filtri()
    p.set('ordinamento', ordinamento)
    return `/api/conti-banca/report?${p}`
  }

  const totale = dati.reduce((s, r) => s + r.totale, 0)
  const chartWidth = Math.max(640, dati.length * 90)
  const intestazione = grafico.raggruppa === 'gruppo' ? 'Gruppo' : 'Categoria'

  return (
    <div className="space-y-5">
      {/* Filtri comuni */}
      <div className="flex flex-wrap gap-2 items-center">
        <Input type="date" value={da} onChange={e => setDa(e.target.value)} className="w-36 h-8 text-sm" />
        <span className="text-sm text-muted-foreground">–</span>
        <Input type="date" value={a} onChange={e => setA(e.target.value)} className="w-36 h-8 text-sm" />

        <Select value={contoId} onValueChange={setContoId}>
          <SelectTrigger className="w-44 h-8 text-sm"><SelectValue placeholder="Tutti i conti" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i conti</SelectItem>
            {conti.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.banca} – {c.numeroConto}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={enteId} onValueChange={setEnteId}>
          <SelectTrigger className="w-44 h-8 text-sm"><SelectValue placeholder="Tutti gli enti" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli enti</SelectItem>
            {enti.map(e => <SelectItem key={e.id} value={String(e.id)}>{e.nome}</SelectItem>)}
          </SelectContent>
        </Select>

        <Button size="sm" onClick={load} disabled={loading}>
          {loading ? 'Carico…' : 'Applica'}
        </Button>
      </div>

      {/* Report PDF */}
      <section className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2"><FileText className="h-4 w-4" />Estratti PDF</h2>
        <div className="flex flex-wrap gap-2">
          {PDF.map(r => (
            <a key={r.ordinamento} href={pdfUrl(r.ordinamento)} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline"><FileText className="h-4 w-4 mr-1" />{r.label}</Button>
            </a>
          ))}
        </div>
      </section>

      {/* Grafici */}
      <section className="rounded-lg border bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-2"><BarChart3 className="h-4 w-4" />Grafici</h2>
          <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
            {GRAFICI.map(g => (
              <button
                key={g.key}
                type="button"
                onClick={() => setGraficoKey(g.key)}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors',
                  g.key === graficoKey ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border p-3 w-fit min-w-48">
          <div className="text-xs text-muted-foreground">Totale {grafico.tipo} periodo</div>
          <div className={cn('text-lg font-bold', coloreTesto)}>{fmtEur(totale)}</div>
        </div>

        {dati.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-12">
            {loading ? 'Caricamento…' : `Nessuna ${grafico.tipo === 'uscite' ? 'uscita' : 'entrata'} nel periodo selezionato`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <ResponsiveContainer width={chartWidth} height={360}>
              <BarChart data={dati} margin={{ top: 4, right: 16, left: 0, bottom: 56 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                <XAxis dataKey="etichetta" tick={{ fontSize: 11 }} angle={-40} textAnchor="end" interval={0} height={70} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `€${(v / 1000).toFixed(1)}k`} width={52} />
                <Tooltip content={<CustomTooltip colore={coloreTesto} />} />
                <Bar dataKey="totale" fill={coloreBarra} radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {dati.length > 0 && (
          <div className="rounded-lg border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2 text-left">{intestazione}</th>
                  <th className="px-3 py-2 text-right">Totale {grafico.tipo}</th>
                  <th className="px-3 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dati.map(r => (
                  <tr key={r.etichetta} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-1.5">{r.etichetta}</td>
                    <td className={cn('px-3 py-1.5 text-right font-mono', coloreTesto)}>{fmtEur(r.totale)}</td>
                    <td className="px-3 py-1.5 text-right font-mono text-muted-foreground">
                      {totale > 0 ? `${((r.totale / totale) * 100).toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
