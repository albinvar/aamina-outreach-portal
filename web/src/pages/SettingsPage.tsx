import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CircleCheck, CircleAlert, Loader2, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Pick } from '@/components/Pick'
import PageHeader from '@/components/PageHeader'
import { api, type Channel, type Providers, type Settings } from '@/lib/api'

type Customer = { id: number; domain: string; email: string }

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null), [prov, setProv] = useState<Providers | null>(null), [saving, setSaving] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([]), [paste, setPaste] = useState('')
  const loadCustomers = () => api<Customer[]>('/customers').then(setCustomers)
  useEffect(() => { api<{ settings: Settings; providers: Providers }>('/settings').then((r) => { setS(r.settings); setProv(r.providers) }); loadCustomers() }, [])
  if (!s || !prov) return <Skeleton className="h-64" />

  const save = async () => {
    setSaving(true)
    try { await api('/settings', { method: 'PUT', body: s }); toast.success('Settings saved') } catch (e) { toast.error((e as Error).message) } finally { setSaving(false) }
  }
  const company = (k: keyof Settings['company'], v: string) => setS({ ...s, company: { ...s.company, [k]: v } })
  const ProviderPick = ({ label, value, list, onChange }: { label: string; value: string; list: Providers['crawlers']; onChange: (v: string) => void }) => {
    const cur = list.find((p) => p.id === value)
    return (<div className="grid gap-2"><Label>{label}</Label>
      <Select value={value} onValueChange={(v) => v && onChange(v)}><SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{list.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}{!p.ready && ' (no API key)'}</SelectItem>)}</SelectContent></Select>
      {cur && (cur.ready ? <p className="flex items-center gap-1 text-xs text-emerald-600"><CircleCheck className="size-3" />Ready</p>
        : <p className="flex items-center gap-1 text-xs text-amber-600"><CircleAlert className="size-3" />Add the key to the server .env file and restart</p>)}</div>)
  }

  return (
    <div className="grid gap-5">
      <PageHeader title="Settings" description="Providers, your company, services, the email prompt and follow-up rules."
        actions={<Button size="lg" onClick={save} disabled={saving}>{saving && <Loader2 className="animate-spin" />}Save changes</Button>} />
      <Tabs defaultValue="providers">
        <TabsList><TabsTrigger value="providers">Providers</TabsTrigger><TabsTrigger value="company">Company & services</TabsTrigger>
          <TabsTrigger value="prompt">Email prompt</TabsTrigger><TabsTrigger value="followups">Follow-ups</TabsTrigger><TabsTrigger value="customers">Customers</TabsTrigger></TabsList>

        <TabsContent value="providers"><Card><CardHeader><CardTitle>Data providers</CardTitle>
          <CardDescription>Firecrawl reads each site as clean markdown. The built-in fetcher needs no key but handles JavaScript-heavy sites worse.</CardDescription></CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <ProviderPick label="Website crawler" value={s.crawler} list={prov.crawlers} onChange={(v) => setS({ ...s, crawler: v })} />
            <ProviderPick label="AI agent" value={s.ai} list={prov.ai} onChange={(v) => setS({ ...s, ai: v })} />
          </CardContent></Card></TabsContent>

        <TabsContent value="company" className="grid gap-5">
          <Card><CardHeader><CardTitle>Your company</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label>Company name</Label><Input value={s.company.name} onChange={(e) => company('name', e.target.value)} /></div>
            <div className="grid gap-2"><Label>Sender name</Label><Input value={s.company.senderName} onChange={(e) => company('senderName', e.target.value)} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>What we do</Label><Textarea rows={3} value={s.company.description} onChange={(e) => company('description', e.target.value)} /></div>
            <div className="grid gap-2"><Label>Phone (letterhead)</Label><Input value={s.company.phone} onChange={(e) => company('phone', e.target.value)} /></div>
            <div className="grid gap-2"><Label>Email (letterhead)</Label><Input value={s.company.email} onChange={(e) => company('email', e.target.value)} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>Address (letterhead)</Label><Textarea rows={2} value={s.company.address} onChange={(e) => company('address', e.target.value)} /></div>
            <div className="grid gap-2"><Label>Proposal package name</Label><Input value={s.proposal.packageName} onChange={(e) => setS({ ...s, proposal: { ...s.proposal, packageName: e.target.value } })} /></div>
            <div className="grid gap-2"><Label>Proposal price</Label><Input value={s.proposal.price} onChange={(e) => setS({ ...s, proposal: { ...s.proposal, price: e.target.value } })} /></div>
            <div className="grid gap-2"><Label>WhatsApp number (with country code)</Label><Input placeholder="919876543210" value={s.company.whatsapp} onChange={(e) => company('whatsapp', e.target.value)} /></div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Services</CardTitle><CardDescription>The AI matches one visible problem to one service.</CardDescription></CardHeader>
            <CardContent className="grid gap-3">
              {s.services.map((sv, i) => (
                <div key={i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[200px_1fr_auto]">
                  <Input placeholder="Service" value={sv.name} onChange={(e) => setS({ ...s, services: s.services.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })} />
                  <Input placeholder="Problems it fixes" value={sv.fixes} onChange={(e) => setS({ ...s, services: s.services.map((x, j) => j === i ? { ...x, fixes: e.target.value } : x) })} />
                  <Button variant="ghost" size="icon" aria-label="Remove service" onClick={() => setS({ ...s, services: s.services.filter((_, j) => j !== i) })}><Trash2 /></Button>
                </div>))}
              <Button variant="outline" className="w-fit" onClick={() => setS({ ...s, services: [...s.services, { name: '', fixes: '' }] })}><Plus />Add service</Button>
            </CardContent></Card>
        </TabsContent>

        <TabsContent value="prompt"><Card><CardHeader><CardTitle>Email prompt</CardTitle>
          <CardDescription>Style instructions for every email. Refine it, re-run a lead, and compare. A WhatsApp button link and an opt-out line are added automatically.</CardDescription></CardHeader>
          <CardContent><Textarea rows={10} value={s.emailPrompt} onChange={(e) => setS({ ...s, emailPrompt: e.target.value })} /></CardContent></Card></TabsContent>

        <TabsContent value="followups" className="grid gap-5">
          <Card><CardHeader><CardTitle>Follow-up sequence</CardTitle><CardDescription>After the first email is sent, each step waits this many days, then drafts the next attempt for your approval. Nothing sends by itself. WhatsApp steps switch to email unless the contact clicked our link or is an existing customer.</CardDescription></CardHeader>
            <CardContent className="grid gap-3">
              {s.sequence.map((st, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm">
                  <span className="w-20 font-medium">Attempt {i + 2}</span>after
                  <Input type="number" min={1} max={60} className="w-20" value={st.days} onChange={(e) => setS({ ...s, sequence: s.sequence.map((x, j) => j === i ? { ...x, days: Number(e.target.value) } : x) })} />days via
                  <Pick className="w-36" value={st.channel} onChange={(v) => setS({ ...s, sequence: s.sequence.map((x, j) => j === i ? { ...x, channel: v as Channel } : x) })} options={[{ value: 'email', label: 'Email' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'linkedin', label: 'LinkedIn' }, { value: 'call', label: 'Call script' }]} />
                  <Button variant="ghost" size="icon" aria-label="Remove step" className="ml-auto" onClick={() => setS({ ...s, sequence: s.sequence.filter((_, j) => j !== i) })}><Trash2 /></Button>
                </div>))}
              <Button variant="outline" className="w-fit" onClick={() => setS({ ...s, sequence: [...s.sequence, { days: 5, channel: 'email' }] })}><Plus />Add step</Button>
            </CardContent></Card>
          <Card><CardHeader><CardTitle>Follow-up cases</CardTitle><CardDescription>What to do for each outcome. Reply means stop and a human takes over. Unsubscribe means never email again (built in).</CardDescription></CardHeader>
            <CardContent className="grid gap-4">
              {([['ignored', 'Ignored (no response)'], ['opened', 'Opened only'], ['clicked', 'Clicked the WhatsApp link']] as const).map(([k, label]) => (
                <div key={k} className="grid gap-2"><Label>{label}</Label><Textarea rows={3} value={s.playbook[k]} onChange={(e) => setS({ ...s, playbook: { ...s.playbook, [k]: e.target.value } })} /></div>))}
            </CardContent></Card>
        </TabsContent>

        <TabsContent value="customers"><Card><CardHeader><CardTitle>Customer history</CardTitle>
          <CardDescription>Leads whose domain or email is listed here are flagged <Badge variant="outline" className="border-orange-400 text-orange-600">Warm</Badge> and get a warmer email.</CardDescription></CardHeader>
          <CardContent className="grid gap-4">
            <Textarea rows={4} placeholder="Paste domains or emails, separated by spaces, commas or new lines" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <Button className="w-fit" variant="outline" onClick={async () => { const r = await api<{ added: number }>('/customers', { body: { text: paste } }); toast.success(`Added ${r.added}`); setPaste(''); loadCustomers() }}>Add customers</Button>
            <div className="flex flex-wrap gap-2">{customers.map((c) => (
              <Badge key={c.id} variant="secondary" className="gap-1">{(c as { name?: string }).name || c.email || c.domain}
                <button aria-label="Remove" onClick={async () => { await api(`/customers/${c.id}`, { method: 'DELETE' }); loadCustomers() }}>×</button></Badge>))}
              {customers.length === 0 && <p className="text-sm text-muted-foreground">No customers added yet.</p>}</div>
          </CardContent></Card></TabsContent>
      </Tabs>
    </div>
  )
}
