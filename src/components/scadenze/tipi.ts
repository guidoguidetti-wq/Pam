export interface Scadenziario {
  id: number
  nome: string
  periodoDa: string | null
  periodoA: string | null
  avvisi: string | null
  fileUrl: string | null
  emailAttiva: boolean
  oraInvio: number
  destinatari: string
  ultimoInvio: string | null
  ultimoEsito: string | null
  categorie: {
    id: number
    nome: string
    colore: string
    attiva: boolean
    scadenze: { id: number; data: string }[]
  }[]
}
