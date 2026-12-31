'use client'

import { Trash2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import RifiutiPanel from '@/components/scadenze/RifiutiPanel'

// Un tab per tipo di scadenziario: i prossimi tipi si aggiungono qui
const TIPI = [{ id: 'RIFIUTI', label: 'Rifiuti', icon: Trash2, Panel: RifiutiPanel }]

export default function ScadenzeClient() {
  return (
    <div className="p-4 space-y-4 max-w-5xl">
      <h1 className="text-xl font-bold">Scadenze</h1>
      <Tabs defaultValue={TIPI[0].id}>
        <TabsList>
          {TIPI.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id}><Icon className="h-4 w-4 mr-1.5" />{label}</TabsTrigger>
          ))}
        </TabsList>
        {TIPI.map(({ id, Panel }) => (
          <TabsContent key={id} value={id} className="mt-4"><Panel /></TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
