export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import AppLayout from '@/components/layout/AppLayout'
import DashboardClient from '@/components/dashboard/DashboardClient'
import { prisma } from '@/lib/prisma'

export default async function DashboardPage() {
  const session = await auth()
  if (!session) redirect('/login')

  // Anagrafiche per il dialog di modifica task aperto dalla dashboard
  const [committenti, clienti] = await Promise.all([
    prisma.committente.findMany({
      where: { attivo: true },
      select: { id: true, ragioneSociale: true },
      orderBy: { ragioneSociale: 'asc' },
    }),
    prisma.cliente.findMany({
      where: { attivo: true },
      select: { id: true, ragioneSociale: true, committenteId: true },
      orderBy: { ragioneSociale: 'asc' },
    }),
  ])

  return (
    <AppLayout>
      <DashboardClient committenti={committenti} clienti={clienti} />
    </AppLayout>
  )
}
