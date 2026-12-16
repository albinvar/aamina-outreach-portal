import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { api } from '@/lib/api'
import { useRoute } from '@/lib/router'
import Login from '@/pages/Login'
import Shell from '@/pages/Shell'
import Batches from '@/pages/Batches'
import BatchDetail from '@/pages/BatchDetail'
import LeadDetail from '@/pages/LeadDetail'
import SettingsPage from '@/pages/SettingsPage'
import Outreach from '@/pages/Outreach'
import CrmPage from '@/pages/CrmPage'

export type User = { id: number; email: string; name: string }

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const route = useRoute()
  useEffect(() => { api<User>('/me').then(setUser).catch(() => setUser(null)) }, [])
  useEffect(() => {
    const on = () => { setUser((u) => { if (u) toast.error('Your session expired. Please sign in again.'); return null }) }
    addEventListener('session-expired', on)
    return () => removeEventListener('session-expired', on)
  }, [])
  const logout = useCallback(async () => { await api('/logout', { method: 'POST' }).catch(() => {}); setUser(null) }, [])

  let page = <Batches />
  const batch = route.match(/^\/batch\/(\d+)$/), lead = route.match(/^\/lead\/(\d+)$/)
  if (batch) page = <BatchDetail id={Number(batch[1])} />
  else if (lead) page = <LeadDetail id={Number(lead[1])} />
  else if (route.startsWith('/settings')) page = <SettingsPage />
  else if (route.startsWith('/outreach')) page = <Outreach />
  else if (route.startsWith('/crm')) page = <CrmPage />

  return (
    <>
      {user === undefined ? null : user ? <Shell user={user} onLogout={logout} route={route}>{page}</Shell> : <Login onLogin={setUser} />}
      <Toaster richColors position="top-right" />
    </>
  )
}
