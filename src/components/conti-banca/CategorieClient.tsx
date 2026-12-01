'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Pencil, Check, X, Search, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

type EnteCategoria = {
  id: number
  categoria: string
  gruppo: string | null
  inestratto: boolean
  ingrafico: boolean
}

export function CategorieClient() {
  const [categorie, setCategorie] = useState<EnteCategoria[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editId, setEditId] = useState<number | null>(null)
  const [editNome, setEditNome] = useState('')
  const [nuova, setNuova] = useState('')
  const [nuovoGruppo, setNuovoGruppo] = useState('')
  const [editGruppoId, setEditGruppoId] = useState<number | null>(null)
  const [editGruppo, setEditGruppo] = useState('')
  const gruppoEditClosed = useRef(false)

  function load() {
    setLoading(true)
    fetch('/api/conti-banca/enti-categorie')
      .then(r => r.json())
      .then(data => { setCategorie(data); setLoading(false) })
      .catch(() => { toast.error('Errore caricamento categorie'); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const filtered = categorie.filter(c => {
    const q = search.toLowerCase()
    return c.categoria.toLowerCase().includes(q) || (c.gruppo ?? '').toLowerCase().includes(q)
  })

  const gruppi = Array.from(new Set(categorie.map(c => c.gruppo).filter(Boolean) as string[]))
    .sort((x, y) => x.localeCompare(y, 'it'))

  /** Riusa la grafia di un gruppo già esistente (confronto case-insensitive) */
  function normalizzaGruppo(valore: string): string | null {
    const v = valore.trim()
    if (!v) return null
    return gruppi.find(g => g.toLowerCase() === v.toLowerCase()) ?? v
  }

  function startEditGruppo(c: EnteCategoria) {
    gruppoEditClosed.current = false
    setEditGruppoId(c.id)
    setEditGruppo(c.gruppo ?? '')
  }

  function cancelEditGruppo() {
    gruppoEditClosed.current = true
    setEditGruppoId(null)
  }

  async function saveGruppo(c: EnteCategoria) {
    if (gruppoEditClosed.current) return
    gruppoEditClosed.current = true
    const gruppo = normalizzaGruppo(editGruppo)
    if (gruppo === (c.gruppo ?? null)) { setEditGruppoId(null); return }
    try {
      const res = await fetch(`/api/conti-banca/enti-categorie?id=${c.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gruppo }),
      })
      if (!res.ok) throw new Error()
      setCategorie(prev => prev.map(x => x.id === c.id ? { ...x, gruppo } : x))
      setEditGruppoId(null)
      toast.success('Gruppo aggiornato')
    } catch {
      gruppoEditClosed.current = false
      toast.error('Errore aggiornamento gruppo')
    }
  }

  function startEdit(c: EnteCategoria) {
    setEditId(c.id)
    setEditNome(c.categoria)
  }

  function cancelEdit() {
    setEditId(null)
    setEditNome('')
  }

  async function saveNome(id: number) {
    if (!editNome.trim()) { toast.error('La categoria è obbligatoria'); return }
    try {
      const res = await fetch(`/api/conti-banca/enti-categorie?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria: editNome.trim() }),
      })
      if (!res.ok) throw new Error()
      setCategorie(prev => prev.map(c => c.id === id ? { ...c, categoria: editNome.trim() } : c))
      cancelEdit()
      toast.success('Categoria aggiornata')
    } catch {
      toast.error('Errore aggiornamento')
    }
  }

  async function toggleFlag(c: EnteCategoria, campo: 'inestratto' | 'ingrafico') {
    const valorePrecedente = c[campo]
    const nuovoValore = !valorePrecedente
    setCategorie(prev => prev.map(x => x.id === c.id ? { ...x, [campo]: nuovoValore } : x))
    try {
      const res = await fetch(`/api/conti-banca/enti-categorie?id=${c.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [campo]: nuovoValore }),
      })
      if (!res.ok) throw new Error()
    } catch {
      setCategorie(prev => prev.map(x => x.id === c.id ? { ...x, [campo]: valorePrecedente } : x))
      toast.error('Errore aggiornamento')
    }
  }

  async function addCategoria() {
    const categoria = nuova.trim()
    if (!categoria) return
    try {
      const res = await fetch('/api/conti-banca/enti-categorie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria, gruppo: normalizzaGruppo(nuovoGruppo) }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        toast.error(data?.error ?? 'Errore creazione')
        return
      }
      const created = await res.json()
      setCategorie(prev => [...prev, created].sort((a, b) => a.categoria.localeCompare(b.categoria)))
      setNuova('')
      setNuovoGruppo('')
      toast.success('Categoria creata')
    } catch {
      toast.error('Errore creazione')
    }
  }

  async function removeCategoria(id: number) {
    if (!confirm('Eliminare questa categoria?')) return
    try {
      const res = await fetch(`/api/conti-banca/enti-categorie?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setCategorie(prev => prev.filter(c => c.id !== id))
      toast.success('Categoria eliminata')
    } catch {
      toast.error('Errore eliminazione')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca categoria o gruppo…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>

        <div className="flex gap-2 items-center">
          <Input
            placeholder="Nuova categoria…"
            value={nuova}
            onChange={e => setNuova(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addCategoria() }}
            className="h-8 text-sm w-48"
          />
          <Input
            placeholder="Gruppo…"
            value={nuovoGruppo}
            onChange={e => setNuovoGruppo(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addCategoria() }}
            list="gruppi-datalist"
            className="h-8 text-sm w-40"
          />
          <Button size="sm" onClick={addCategoria}>
            <Plus className="h-4 w-4 mr-1" />Aggiungi
          </Button>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">{filtered.length} categorie</div>

      <datalist id="gruppi-datalist">
        {gruppi.map(g => <option key={g} value={g} />)}
      </datalist>

      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide">
            <tr>
              <th className="px-3 py-2 text-left">Categoria</th>
              <th className="px-3 py-2 text-left">Gruppo</th>
              <th className="px-3 py-2 text-center">In estratto</th>
              <th className="px-3 py-2 text-center">In grafico</th>
              <th className="px-3 py-2 w-20"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">Caricamento…</td></tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">Nessuna categoria trovata</td></tr>
            )}
            {filtered.map(c => {
              const isEditing = editId === c.id
              return (
                <tr key={c.id} className={isEditing ? 'bg-muted/20' : 'hover:bg-muted/30 transition-colors'}>
                  <td className="px-3 py-2 min-w-[180px]">
                    {isEditing ? (
                      <Input
                        value={editNome}
                        onChange={ev => setEditNome(ev.target.value)}
                        className="h-7 text-sm"
                        onKeyDown={ev => { if (ev.key === 'Enter') saveNome(c.id); if (ev.key === 'Escape') cancelEdit() }}
                        autoFocus
                      />
                    ) : (
                      <span className="font-medium">{c.categoria}</span>
                    )}
                  </td>

                  <td className="px-3 py-2 min-w-[160px]">
                    {editGruppoId === c.id ? (
                      <Input
                        autoFocus
                        value={editGruppo}
                        onChange={ev => setEditGruppo(ev.target.value)}
                        placeholder="Gruppo…"
                        list="gruppi-datalist"
                        className="h-7 text-sm"
                        onBlur={() => saveGruppo(c)}
                        onKeyDown={ev => {
                          if (ev.key === 'Enter') { ev.preventDefault(); saveGruppo(c) }
                          if (ev.key === 'Escape') { ev.preventDefault(); cancelEditGruppo() }
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        title="Clicca per modificare il gruppo"
                        className="group flex items-center gap-1 rounded px-1 -mx-1 hover:bg-muted/60 text-left"
                        onClick={() => startEditGruppo(c)}
                      >
                        {c.gruppo
                          ? <span className="text-sm">{c.gruppo}</span>
                          : <span className="text-xs text-muted-foreground">—</span>}
                        <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground" />
                      </button>
                    )}
                  </td>

                  <td className="px-3 py-2 text-center">
                    <Switch checked={c.inestratto} onCheckedChange={() => toggleFlag(c, 'inestratto')} />
                  </td>

                  <td className="px-3 py-2 text-center">
                    <Switch checked={c.ingrafico} onCheckedChange={() => toggleFlag(c, 'ingrafico')} />
                  </td>

                  <td className="px-3 py-2 text-center">
                    <div className="flex justify-center gap-2">
                      {isEditing ? (
                        <>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-green-600 hover:text-green-700" onClick={() => saveNome(c.id)}>
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-muted-foreground" onClick={cancelEdit}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-muted-foreground hover:text-foreground" onClick={() => startEdit(c)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-muted-foreground hover:text-destructive" onClick={() => removeCategoria(c.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
