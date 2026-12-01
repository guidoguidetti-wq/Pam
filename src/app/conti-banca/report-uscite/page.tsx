import { redirect } from 'next/navigation'

// Vecchio indirizzo del grafico uscite: ora i report sono raccolti in /conti-banca/reports
export default function ReportUscitePage() {
  redirect('/conti-banca/reports')
}
