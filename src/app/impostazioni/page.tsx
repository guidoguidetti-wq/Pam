export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import AppLayout from '@/components/layout/AppLayout'
import EmailReminderSettings from '@/components/impostazioni/EmailReminderSettings'

export const metadata = { title: 'Impostazioni — PAM' }

export default async function ImpostazioniPage() {
  const session = await auth()
  if (!session) redirect('/login')

  return (
    <AppLayout>
      <div className="p-4 space-y-4 max-w-2xl">
        <h1 className="text-xl font-bold">Impostazioni</h1>
        <EmailReminderSettings />
      </div>
    </AppLayout>
  )
}
