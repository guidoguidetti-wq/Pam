'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { AlertTriangle, Loader2, Mail, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

const emailRe = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/
const splitEmail = (s: string) => s.split(/[;,]/).map((x) => x.trim()).filter(Boolean)

const schema = z
  .object({
    attivo: z.boolean(),
    intervalloOre: z.coerce.number().int('Numero intero').min(1, 'Minimo 1 ora').max(720, 'Massimo 720 ore'),
    oraInvio: z.number().int().min(0).max(23),
    destinatari: z.string().trim().max(2000),
  })
  .superRefine((v, ctx) => {
    const errati = splitEmail(v.destinatari).filter((e) => !emailRe.test(e))
    if (errati.length) ctx.addIssue({ code: 'custom', path: ['destinatari'], message: `Indirizzi non validi: ${errati.join(', ')}` })
    if (v.attivo && splitEmail(v.destinatari).length === 0) {
      ctx.addIssue({ code: 'custom', path: ['destinatari'], message: 'Inserire almeno un destinatario' })
    }
  })
type FormValues = z.infer<typeof schema>

interface Impostazioni {
  attivo: boolean
  intervalloOre: number
  oraInvio: number
  prossimoInvio?: string | null
  destinatari: string
  ultimoInvio: string | null
  ultimoEsito: string | null
  smtpConfigurato?: boolean
}

export default function EmailReminderSettings() {
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [info, setInfo] = useState<Impostazioni | null>(null)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { attivo: false, intervalloOre: 24, oraInvio: 8, destinatari: '' },
  })
  const attivo = form.watch('attivo')
  const oraInvio = form.watch('oraInvio')

  function carica() {
    return fetch('/api/impostazioni/email-reminder')
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d: Impostazioni) => {
        setInfo(d)
        form.reset({ attivo: d.attivo, intervalloOre: d.intervalloOre, oraInvio: d.oraInvio, destinatari: d.destinatari })
      })
  }

  useEffect(() => {
    carica()
      .catch(() => toast.error('Errore nel caricamento delle impostazioni'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function onSubmit(values: FormValues) {
    const res = await fetch('/api/impostazioni/email-reminder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => null)
      toast.error(err?.details?.[0]?.message ?? err?.error ?? 'Errore nel salvataggio')
      return
    }
    await carica()
    toast.success('Impostazioni salvate')
  }

  async function inviaOra() {
    if (form.formState.isDirty) {
      toast.error('Salva prima le modifiche')
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/impostazioni/email-reminder/invia', { method: 'POST' })
      const d = await res.json().catch(() => null)
      if (!res.ok) throw new Error(d?.error ?? 'Invio fallito')
      toast.success(`Email inviata a ${d.destinatari.length} destinatari`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Invio fallito')
    } finally {
      await carica().catch(() => {})
      setSending(false)
    }
  }

  if (loading) {
    return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
  }

  const prossimo = info?.prossimoInvio ? new Date(info.prossimoInvio) : null
  const fmt = (d: Date) => d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b bg-amber-50 dark:bg-amber-950/20">
        <Mail className="h-4 w-4 text-amber-500" />
        <h2 className="text-sm font-semibold text-amber-700 dark:text-amber-400">Email promemoria</h2>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="p-4 space-y-4">
        <p className="text-xs text-muted-foreground">
          Invia periodicamente il contenuto del riquadro <strong>Reminders</strong> della dashboard e
          titolo e note dei task aperti con priorità <strong>urgente</strong> e <strong>alta</strong>.
        </p>

        {info?.smtpConfigurato === false && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Server SMTP non configurato: impostare le variabili d&apos;ambiente SMTP_HOST, SMTP_USER, SMTP_PASS (e SMTP_FROM).
          </div>
        )}

        <div className="flex items-center gap-3">
          <Switch
            id="attivo"
            checked={attivo}
            onCheckedChange={(v) => form.setValue('attivo', v, { shouldDirty: true, shouldValidate: true })}
          />
          <Label htmlFor="attivo">Invio automatico attivo</Label>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="oraInvio">Ora di invio</Label>
          <Select
            value={String(oraInvio)}
            onValueChange={(v) => form.setValue('oraInvio', Number(v), { shouldDirty: true })}
          >
            <SelectTrigger id="oraInvio" className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, h) => (
                <SelectItem key={h} value={String(h)}>{String(h).padStart(2, '0')}:00</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            L&apos;email parte entro l&apos;ora indicata (es. 08:00 → tra le 08:00 e le 08:59). Con intervalli
            inferiori a 24 ore è l&apos;ora del primo invio della giornata.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="intervalloOre">Invia ogni (ore)</Label>
          <Input id="intervalloOre" type="number" min={1} max={720} className="w-32" {...form.register('intervalloOre')} />
          {form.formState.errors.intervalloOre && (
            <p className="text-xs text-red-600">{form.formState.errors.intervalloOre.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="destinatari">Destinatari</Label>
          <Textarea
            id="destinatari"
            rows={2}
            placeholder="nome@dominio.it; altro@dominio.it"
            className="text-sm"
            {...form.register('destinatari')}
          />
          <p className="text-xs text-muted-foreground">Più indirizzi separati da punto e virgola (;)</p>
          {form.formState.errors.destinatari && (
            <p className="text-xs text-red-600">{form.formState.errors.destinatari.message}</p>
          )}
        </div>

        <div className="text-xs text-muted-foreground space-y-0.5 border-t pt-3">
          <p>Ultimo invio: {info?.ultimoInvio ? fmt(new Date(info.ultimoInvio)) : 'mai'}</p>
          {prossimo && <p>Prossimo invio: {fmt(prossimo)} (entro l&apos;ora successiva)</p>}
          {info?.ultimoEsito && (
            <p className={info.ultimoEsito.startsWith('ERRORE') ? 'text-red-600' : undefined}>
              Esito: {info.ultimoEsito}
            </p>
          )}
        </div>

        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={inviaOra} disabled={sending || form.formState.isSubmitting}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
            Invia ora
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
            Salva
          </Button>
        </div>
      </form>
    </div>
  )
}
