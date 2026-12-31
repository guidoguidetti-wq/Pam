import React from 'react'
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'

export type VoceReport = { data: string; nome: string; colore: string }

const s = StyleSheet.create({
  page: { fontSize: 9, fontFamily: 'Helvetica', padding: 28, color: '#111' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 },
  title: { fontSize: 13, fontFamily: 'Helvetica-Bold' },
  colonne: { flexDirection: 'row', gap: 16 },
  colonna: { flex: 1 },
  mese: { backgroundColor: '#0f172a', color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 10, padding: '4 6', marginBottom: 2 },
  riga: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#cbd5e1', padding: '3 4' },
  giorno: { width: 42, fontFamily: 'Helvetica-Bold' },
  voci: { flex: 1, gap: 2 },
  voce: { flexDirection: 'row' },
  punto: { width: 7, height: 7, borderRadius: 3.5, marginRight: 5, marginTop: 1.5 },
})

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => {
  const t = new Date(iso).toLocaleDateString('it-IT', { timeZone: 'UTC', ...o })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Elenco compatto delle scadenze: due mesi affiancati per pagina A4 */
export function ScadenzeReportDocument({ titolo, voci }: { titolo: string; voci: VoceReport[] }) {
  const mesi = new Map<string, Map<string, VoceReport[]>>()
  for (const v of [...voci].sort((a, b) => a.data.localeCompare(b.data))) {
    const m = v.data.slice(0, 7)
    if (!mesi.has(m)) mesi.set(m, new Map())
    const giorni = mesi.get(m)!
    giorni.set(v.data, [...(giorni.get(v.data) ?? []), v])
  }
  const elenco = [...mesi]
  const pagine = Array.from({ length: Math.ceil(elenco.length / 2) }, (_, i) => elenco.slice(i * 2, i * 2 + 2))

  return (
    <Document title={titolo}>
      {pagine.map((coppia, i) => (
        <Page key={i} size="A4" style={s.page}>
          <View style={s.header}>
            <Text style={s.title}>{titolo}</Text>
            <Text>{i + 1}/{pagine.length}</Text>
          </View>
          <View style={s.colonne}>
            {[0, 1].map((c) => (
              <View key={c} style={s.colonna}>
                {coppia[c] && <Text style={s.mese}>{fmt(coppia[c][0] + '-01', { month: 'long', year: 'numeric' })}</Text>}
                {coppia[c] && [...coppia[c][1]].map(([g, vv]) => (
                  <View key={g} style={s.riga} wrap={false}>
                    <Text style={s.giorno}>{fmt(g, { weekday: 'short' })} {g.slice(8)}</Text>
                    <View style={s.voci}>
                      {vv.map((v) => (
                        <View key={v.nome} style={s.voce}>
                          <View style={[s.punto, { backgroundColor: v.colore }]} />
                          <Text style={{ flex: 1 }}>{v.nome}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Page>
      ))}
    </Document>
  )
}
