export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import AppLayout from '@/components/layout/AppLayout'
import ScadenzeClient from '@/components/scadenze/ScadenzeClient'

export const metadata = { title: 'Scadenze — PAM' }

export default async function ScadenzePage() {
  const session = await auth()
  if (!session) redirect('/login')

  return (
    <AppLayout>
      <ScadenzeClient />
    </AppLayout>
  )
}
