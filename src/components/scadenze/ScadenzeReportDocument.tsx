import React from 'react'
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'

export type VoceReport = { data: string; nome: string; colore: string }

const s = StyleSheet.create({
  page: { fontSize: 8, fontFamily: 'Helvetica', padding: 24, color: '#111' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 },
  title: { fontSize: 12, fontFamily: 'Helvetica-Bold' },
  coppia: { flexDirection: 'row', gap: 14, marginBottom: 10 },
  colonna: { flex: 1 },
  mese: { backgroundColor: '#0f172a', color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 9, padding: '3 5' },
  riga: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#cbd5e1', padding: '1.5 4' },
  giorno: { width: 34, fontFamily: 'Helvetica-Bold' },
  voci: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  voce: { flexDirection: 'row' },
  punto: { width: 6, height: 6, borderRadius: 3, marginRight: 3, marginTop: 1.5 },
})

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => {
  const t = new Date(iso).toLocaleDateString('it-IT', { timeZone: 'UTC', ...o })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Elenco compatto delle scadenze: quattro mesi per pagina A4 (due sopra e due sotto) */
export function ScadenzeReportDocument({ titolo, voci }: { titolo: string; voci: VoceReport[] }) {
  const mesi = new Map<string, Map<string, VoceReport[]>>()
  for (const v of [...voci].sort((a, b) => a.data.localeCompare(b.data))) {
    const m = v.data.slice(0, 7)
    if (!mesi.has(m)) mesi.set(m, new Map())
    const giorni = mesi.get(m)!
    giorni.set(v.data, [...(giorni.get(v.data) ?? []), v])
  }
  const elenco = [...mesi]
  const coppie = Array.from({ length: Math.ceil(elenco.length / 2) }, (_, i) => elenco.slice(i * 2, i * 2 + 2))

  return (
    <Document title={titolo}>
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          <Text style={s.title}>{titolo}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber}/${totalPages}`} />
        </View>
        {coppie.map((coppia, i) => (
          <View key={i} style={s.coppia} wrap={false} break={i > 0 && i % 2 === 0}>
            {[0, 1].map((c) => (
              <View key={c} style={s.colonna}>
                {coppia[c] && <Text style={s.mese}>{fmt(coppia[c][0] + '-01', { month: 'long', year: 'numeric' })}</Text>}
                {coppia[c] && [...coppia[c][1]].map(([g, vv]) => (
                  <View key={g} style={s.riga}>
                    <Text style={s.giorno}>{fmt(g, { weekday: 'short' })} {g.slice(8)}</Text>
                    <View style={s.voci}>
                      {vv.map((v) => (
                        <View key={v.nome} style={s.voce}>
                          <View style={[s.punto, { backgroundColor: v.colore }]} />
                          <Text>{v.nome}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  )
}
