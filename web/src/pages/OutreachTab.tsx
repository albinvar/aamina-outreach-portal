import { useState } from 'react'
import { toast } from 'sonner'
import { CirclePause, CirclePlay, Loader2, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pick } from '@/components/Pick'
import { api, type Lead, type Providers, type Touch } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import TouchCard from './TouchCard'

const STATE: Record<string, string> = { none: 'Not started: approve the first email', active: 'Active', paused: 'Paused', replied: 'Replied: a human takes over', unsubscribed: 'Unsubscribed: never email again', bounced: 'Bounced', completed: 'Sequence complete' }

export default function OutreachTab({ lead }: { lead: Lead }) {
  const { data, reload } = usePoll(() => api<{ touches: Touch[]; state: string; contact_phone: string; whatsappAllowed: boolean }>(`/leads/${lead.id}/touches`), [lead.id])
  const { data: cfg } = usePoll(() => api<{ providers: Providers }>('/settings'), [])
  const [channel, setChannel] = useState('auto'), [busy, setBusy] = useState(false), [phone, setPhone] = useState<string | null>(null)
  if (!data) return null
  const stopped = ['replied', 'unsubscribed', 'bounced'].includes(data.state)
  const plan = async () => {
    setBusy(true)
    try { await api(`/leads/${lead.id}/plan-next`, { body: channel === 'auto' ? {} : { channel } }); toast.success('Next attempt drafted. Review it below.'); reload() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const setState = async (state: string) => { await api(`/leads/${lead.id}/outreach-state`, { body: { state } }); reload() }
  const touches = data.touches.map((t) => ({ ...t, contact_phone: lead.contact_phone, contact_email: lead.contact_email, company: lead.company }))
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={stopped ? 'destructive' : 'secondary'}>{STATE[data.state] ?? data.state}</Badge>
        {!stopped && data.touches.length > 0 && <>
          <Pick className="w-44" value={channel} onChange={setChannel} options={[{ value: 'auto', label: 'Next channel: per plan' }, { value: 'email', label: 'Email' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'linkedin', label: 'LinkedIn' }, { value: 'call', label: 'Call script' }]} />
          <Button variant="outline" disabled={busy} onClick={plan}>{busy ? <Loader2 className="animate-spin" /> : <Plus />}Plan next attempt</Button>
          {data.state === 'active' ? <Button variant="ghost" onClick={() => setState('paused')}><CirclePause />Pause</Button> : <Button variant="ghost" onClick={() => setState('active')}><CirclePlay />Resume</Button>}</>}
      </div>
      <p className="text-xs text-muted-foreground">WhatsApp is only used after the contact clicks our link or if they are an existing customer. {data.whatsappAllowed ? 'WhatsApp is unlocked for this lead.' : 'Not unlocked yet for this lead.'}</p>
      <div className="flex max-w-sm gap-2"><Input placeholder="Phone for WhatsApp / calls (with country code)" value={phone ?? lead.contact_phone ?? ''} onChange={(e) => setPhone(e.target.value)} />
        <Button variant="outline" onClick={async () => { try { await api(`/leads/${lead.id}`, { method: 'PATCH', body: { contact_phone: phone ?? lead.contact_phone } }); toast.success('Saved'); reload() } catch (e) { toast.error((e as Error).message) } }}>Save</Button></div>
      {touches.length === 0 && <p className="text-sm text-muted-foreground">No attempts yet. Approve the email on the "Research & email" tab to start the sequence. Later attempts are drafted automatically when they are due, and always wait for your approval.</p>}
      {touches.map((t) => <TouchCard key={`${t.id}-${t.status}-${t.outcome}`} t={t as Touch} smtp={!!cfg?.providers.smtp} onChange={reload} />)}
    </div>
  )
}
