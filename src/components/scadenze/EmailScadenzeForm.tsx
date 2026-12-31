'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2, Mail, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type { Scadenziario } from '@/components/scadenze/tipi'

const schema = z.object({
  nome: z.string().trim().min(1, 'Nome obbligatorio').max(200),
  emailAttiva: z.boolean(),
  oraInvio: z.number().int().min(0).max(23),
  destinatari: z.string().trim().max(2000),
}).refine((v) => !v.emailAttiva || v.destinatari, { path: ['destinatari'], message: 'Inserire almeno un destinatario' })
type FormValues = z.infer<typeof schema>

/** Nome dello scadenziario e avviso email del giorno prima (riutilizzabile per ogni tipo) */
export default function EmailScadenzeForm({ scadenziario: s, onSaved }: { scadenziario: Scadenziario; onSaved: () => Promise<unknown> }) {
  const [invio, setInvio] = useState(false)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { nome: s.nome, emailAttiva: s.emailAttiva, oraInvio: s.oraInvio, destinatari: s.destinatari },
  })
  const { errors, isSubmitting, isDirty } = form.formState

  async function onSubmit(values: FormValues) {
    const res = await fetch(`/api/scadenze/${s.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => null)
      toast.error(d?.details?.[0]?.message ?? d?.error ?? 'Errore nel salvataggio')
      return
    }
    form.reset(values)
    toast.success('Impostazioni salvate')
    await onSaved().catch(() => {})
  }

  async function prova() {
    if (isDirty) { toast.error('Salva prima le modifiche'); return }
    setInvio(true)
    try {
      const res = await fetch(`/api/scadenze/${s.id}/invia`, { method: 'POST' })
      const d = await res.json().catch(() => null)
      if (!res.ok) throw new Error(d?.error ?? 'Invio fallito')
      toast.success('Email di prova inviata')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Invio fallito')
    } finally {
      setInvio(false)
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-lg border bg-card">
      <h3 className="flex items-center gap-2 text-sm font-semibold px-4 py-2.5 border-b"><Mail className="h-4 w-4" />Email il giorno prima</h3>
      <div className="p-4 space-y-4">
        <div className="flex items-center gap-3">
          <Switch
            id="emailAttiva" checked={form.watch('emailAttiva')}
            onCheckedChange={(v) => form.setValue('emailAttiva', v, { shouldDirty: true })}
          />
          <Label htmlFor="emailAttiva">Invio automatico attivo</Label>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="oraScadenze">Ora di invio</Label>
          <Select value={String(form.watch('oraInvio'))} onValueChange={(v) => form.setValue('oraInvio', Number(v), { shouldDirty: true })}>
            <SelectTrigger id="oraScadenze" className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, h) => (
                <SelectItem key={h} value={String(h)}>{String(h).padStart(2, '0')}:00</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Parte entro l&apos;ora indicata (es. 18:00 → tra le 18:00 e le 18:59).</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="destScadenze">Destinatari</Label>
          <Textarea id="destScadenze" rows={2} className="text-sm" placeholder="nome@dominio.it; altro@dominio.it" {...form.register('destinatari')} />
          {errors.destinatari && <p className="text-xs text-red-600">{errors.destinatari.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="nomeScadenze">Nome calendario</Label>
          <Input id="nomeScadenze" {...form.register('nome')} />
          {errors.nome && <p className="text-xs text-red-600">{errors.nome.message}</p>}
        </div>

        <div className="text-xs text-muted-foreground space-y-0.5 border-t pt-3">
          <p>Ultimo invio: {s.ultimoInvio ? new Date(s.ultimoInvio).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) : 'mai'}</p>
          {s.ultimoEsito && <p className={s.ultimoEsito.startsWith('ERRORE') ? 'text-red-600' : undefined}>Esito: {s.ultimoEsito}</p>}
        </div>

        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" size="sm" onClick={prova} disabled={invio || isSubmitting}>
            {invio ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}Prova
          </Button>
          <Button type="submit" size="sm" disabled={isSubmitting}>Salva</Button>
        </div>
      </div>
    </form>
  )
}
