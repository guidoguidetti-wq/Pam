'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, ChevronDown, FileText, Loader2, Plus, Printer, Trash2, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import EmailScadenzeForm from '@/components/scadenze/EmailScadenzeForm'
import type { Scadenziario } from '@/components/scadenze/tipi'

const MAX_MB = 4
const oggiIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
const fmtData = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString('it-IT', { timeZone: 'UTC', ...opts })
const breve = (iso: string) => fmtData(iso, { day: '2-digit', month: '2-digit', year: 'numeric' })

async function chiama(url: string, init?: RequestInit) {
  const res = await fetch(url, init)
  const d = await res.json().catch(() => null)
  if (!res.ok) throw new Error(d?.details?.[0]?.message ?? d?.error ?? 'Operazione non riuscita')
  return d
}
const json = (method: string, body: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export default function RifiutiPanel() {
  const [lista, setLista] = useState<Scadenziario[] | null>(null)
  const [selId, setSelId] = useState<number | null>(null)
  const [caricamento, setCaricamento] = useState(false)
  const [mostraPassate, setMostraPassate] = useState(false)
  const [conferma, setConferma] = useState(false)
  const [nuovaData, setNuovaData] = useState('')
  const [nuovaCat, setNuovaCat] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const carica = useCallback(async () => {
    const d: Scadenziario[] = await chiama('/api/scadenze?tipo=RIFIUTI')
    setLista(d)
    return d
  }, [])

  useEffect(() => {
    carica().catch((e) => { toast.error(e.message); setLista([]) })
  }, [carica])

  /** Esegue un'operazione, ricarica i dati e mostra l'eventuale errore */
  async function esegui(fn: () => Promise<unknown>, ok?: string) {
    try {
      await fn()
      await carica()
      if (ok) toast.success(ok)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Operazione non riuscita')
    }
  }

  async function caricaPdf(file: File) {
    if (file.size > MAX_MB * 1024 * 1024) { toast.error(`PDF troppo grande (massimo ${MAX_MB} MB)`); return }
    setCaricamento(true)
    const fd = new FormData()
    fd.append('file', file)
    await esegui(async () => {
      const s = await chiama('/api/scadenze/rifiuti', { method: 'POST', body: fd })
      setSelId(s.id)
    }, 'Calendario importato: controlla le date')
    setCaricamento(false)
  }

  if (!lista) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>

  const oggi = oggiIso()
  // Predefinito: il calendario valido oggi, altrimenti il più recente
  const sel = lista.find((s) => s.id === selId)
    ?? lista.find((s) => s.periodoDa && s.periodoA && s.periodoDa.slice(0, 10) <= oggi && s.periodoA.slice(0, 10) >= oggi)
    ?? lista[0]

  const pulsanteUpload = (
    <>
      <input
        ref={fileRef} type="file" accept="application/pdf" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) caricaPdf(f) }}
      />
      <Button onClick={() => fileRef.current?.click()} disabled={caricamento} size="sm">
        {caricamento ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />}
        {caricamento ? 'Lettura del PDF…' : 'Carica calendario PDF'}
      </Button>
    </>
  )

  if (!sel) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center space-y-3">
        <p className="text-sm text-muted-foreground">
          Carica il PDF con il calendario di raccolta: i giorni vengono ricavati automaticamente. La lettura può richiedere un minuto.
        </p>
        {pulsanteUpload}
      </div>
    )
  }

  // Date raggruppate per giorno, poi per mese
  const perGiorno = new Map<string, { id: number; nome: string; colore: string }[]>()
  for (const c of sel.categorie) {
    if (!c.attiva) continue
    for (const v of c.scadenze) {
      const g = v.data.slice(0, 10)
      perGiorno.set(g, [...(perGiorno.get(g) ?? []), { id: v.id, nome: c.nome, colore: c.colore }])
    }
  }
  const giorni = [...perGiorno.keys()].sort()
  const passate = giorni.filter((g) => g < oggi).length
  const perMese = new Map<string, string[]>()
  for (const g of giorni) {
    if (!mostraPassate && g < oggi) continue
    perMese.set(g.slice(0, 7), [...(perMese.get(g.slice(0, 7)) ?? []), g])
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {lista.length > 1 ? (
          <Select value={String(sel.id)} onValueChange={(v) => setSelId(Number(v))}>
            <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
            <SelectContent>
              {lista.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.nome}{s.periodoDa && ` (dal ${breve(s.periodoDa)})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : <h2 className="font-semibold">{sel.nome}</h2>}
        {sel.periodoDa && sel.periodoA && (
          <span className="text-xs text-muted-foreground">{breve(sel.periodoDa)} – {breve(sel.periodoA)}</span>
        )}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {sel.fileUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={sel.fileUrl} target="_blank" rel="noreferrer"><FileText className="h-4 w-4 mr-1" />PDF originale</a>
            </Button>
          )}
          {perMese.size > 0 && (
            <Button asChild variant="outline" size="sm">
              <a href={`/api/scadenze/${sel.id}/report${mostraPassate ? '?passate=1' : ''}`} target="_blank" rel="noreferrer">
                <Printer className="h-4 w-4 mr-1" />Stampa elenco
              </a>
            </Button>
          )}
          {pulsanteUpload}
          <Button variant="outline" size="sm" onClick={() => setConferma(true)} aria-label="Elimina calendario">
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      </div>

      {sel.avvisi && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <ul className="space-y-0.5">{sel.avvisi.split('\n').map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_20rem] items-start">
        <div className="rounded-lg border bg-card">
          <div className="flex items-center justify-between px-4 py-2.5 border-b">
            <h3 className="text-sm font-semibold">Giorni di raccolta</h3>
            {passate > 0 && (
              <button
                type="button" onClick={() => setMostraPassate((v) => !v)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {mostraPassate ? 'Nascondi passate' : `Mostra passate (${passate})`}
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', mostraPassate && 'rotate-180')} />
              </button>
            )}
          </div>
          <div className="max-h-[65vh] overflow-y-auto p-4 space-y-4">
            {perMese.size === 0 && <p className="text-sm text-muted-foreground">Nessuna raccolta in programma</p>}
            {[...perMese].map(([mese, gg]) => (
              <div key={mese}>
                <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                  {fmtData(mese + '-01', { month: 'long', year: 'numeric' })}
                </h4>
                {gg.map((g) => (
                  <div key={g} className={cn('flex items-start gap-3 border-b last:border-0 py-1.5', g < oggi && 'opacity-50', g === oggi && 'bg-accent')}>
                    <span className="w-20 shrink-0 text-sm tabular-nums capitalize">
                      {fmtData(g, { weekday: 'short', day: '2-digit' })}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {perGiorno.get(g)!.map((v) => (
                        <span key={v.id} className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: v.colore }} />
                          {v.nome}
                          <button
                            type="button" aria-label={`Elimina ${v.nome} del ${breve(g)}`}
                            className="text-muted-foreground hover:text-red-600"
                            onClick={() => esegui(() => chiama(`/api/scadenze/voci/${v.id}`, { method: 'DELETE' }), 'Data eliminata')}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <form
            className="flex flex-wrap gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!nuovaData || !sel.categorie.some((c) => String(c.id) === nuovaCat)) { toast.error('Scegli data e tipo di rifiuto'); return }
              esegui(() => chiama('/api/scadenze/voci', json('POST', { categoriaId: Number(nuovaCat), data: nuovaData })), 'Data aggiunta')
            }}
          >
            <Input type="date" aria-label="Nuova data" className="w-40" value={nuovaData} onChange={(e) => setNuovaData(e.target.value)} />
            <Select value={nuovaCat} onValueChange={setNuovaCat}>
              <SelectTrigger className="w-48" aria-label="Tipo di rifiuto"><SelectValue placeholder="Tipo di rifiuto" /></SelectTrigger>
              <SelectContent>
                {sel.categorie.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="submit" variant="outline"><Plus className="h-4 w-4 mr-1" />Aggiungi</Button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border bg-card">
            <h3 className="text-sm font-semibold px-4 py-2.5 border-b">Tipi di rifiuto</h3>
            <div className="p-4 space-y-3">
              {sel.categorie.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ background: c.colore }} />
                  <span className="flex-1">{c.nome} <span className="text-xs text-muted-foreground">({c.scadenze.length})</span></span>
                  <Switch
                    checked={c.attiva}
                    onCheckedChange={(attiva) => esegui(() => chiama(`/api/scadenze/categorie/${c.id}`, json('PATCH', { attiva })))}
                  />
                </label>
              ))}
              <p className="text-xs text-muted-foreground">I tipi disattivati non compaiono in elenco né nelle email.</p>
            </div>
          </div>
          <EmailScadenzeForm key={sel.id} scadenziario={sel} onSaved={carica} />
        </div>
      </div>

      <Dialog open={conferma} onOpenChange={setConferma}>
        <DialogContent>
          <DialogHeader><DialogTitle>Eliminare il calendario?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            «{sel.nome}» verrà eliminato con tutte le date, le impostazioni email e il PDF.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConferma(false)}>Annulla</Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConferma(false)
                esegui(() => chiama(`/api/scadenze/${sel.id}`, { method: 'DELETE' }), 'Calendario eliminato')
              }}
            >Elimina</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
