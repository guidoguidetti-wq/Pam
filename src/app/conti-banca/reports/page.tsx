export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import AppLayout from '@/components/layout/AppLayout'
import { ReportsClient } from '@/components/conti-banca/ReportsClient'

export default async function ContiBancaReportsPage() {
  const session = await auth()
  if (!session) redirect('/login')

  return (
    <AppLayout>
      <div className="p-3 space-y-4">
        <h1 className="text-xl font-bold">Conti Banca — Reports</h1>
        <ReportsClient />
      </div>
    </AppLayout>
  )
}
