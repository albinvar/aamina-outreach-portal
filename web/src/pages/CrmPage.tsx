import { useState } from 'react'
import { toast } from 'sonner'
import { Download, Flame, Plus, Search, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Pick } from '@/components/Pick'
import { api, STAGES, STAGE_LABEL, type CrmLead, type Customer } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import { navigate } from '@/lib/router'
import { useConfirm } from '@/components/Confirm'
import PipelineBoard from './PipelineBoard'
import PageHeader from '@/components/PageHeader'
import ErrorState from '@/components/ErrorState'


function AddLead({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ website: '', company: '', contact_name: '', contact_email: '', contact_phone: '' })
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const submit = async () => {
    try {
      const r = await api<{ id: number }>('/leads/manual', { body: f })
      await api(`/leads/${r.id}/rerun`, { method: 'POST' })
      toast.success('Lead added. Research started.'); setOpen(false); setF({ website: '', company: '', contact_name: '', contact_email: '', contact_phone: '' }); onDone(); navigate(`/lead/${r.id}`)
    } catch (e) { toast.error((e as Error).message) }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}><Plus />Add lead</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add a lead</DialogTitle><DialogDescription>Only the website is required. We will crawl it and find their emails and phone numbers.</DialogDescription></DialogHeader>
        <div className="grid gap-3"><Input placeholder="Website *" value={f.website} onChange={set('website')} /><Input placeholder="Company" value={f.company} onChange={set('company')} />
          <Input placeholder="Contact name" value={f.contact_name} onChange={set('contact_name')} /><Input placeholder="Email (optional)" value={f.contact_email} onChange={set('contact_email')} /><Input placeholder="Phone (optional, with country code)" value={f.contact_phone} onChange={set('contact_phone')} /></div>
        <DialogFooter><Button disabled={!f.website} onClick={submit}>Add & research</Button></DialogFooter>
      </DialogContent>
    </Dialog>)
}

function AddCustomer({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ name: '', website: '', contact_name: '', email: '', phone: '', plan: '', value: '' })
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}><Plus />Add customer</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add a customer</DialogTitle><DialogDescription>Existing customers are flagged warm when they show up as leads.</DialogDescription></DialogHeader>
        <div className="grid gap-3"><Input placeholder="Company name" value={f.name} onChange={set('name')} /><Input placeholder="Website" value={f.website} onChange={set('website')} />
          <Input placeholder="Contact name" value={f.contact_name} onChange={set('contact_name')} /><Input placeholder="Email" value={f.email} onChange={set('email')} /><Input placeholder="Phone" value={f.phone} onChange={set('phone')} />
          <Input placeholder="Plan" value={f.plan} onChange={set('plan')} /><Input placeholder="Value (e.g. Rs. 6,999 / month)" value={f.value} onChange={set('value')} /></div>
        <DialogFooter><Button onClick={async () => { try { await api('/customers/new', { body: f }); toast.success('Customer saved'); setOpen(false); onDone() } catch (e) { toast.error((e as Error).message) } }}>Save customer</Button></DialogFooter>
      </DialogContent>
    </Dialog>)
}

export default function CrmPage() {
  const confirm = useConfirm()
  const [q, setQ] = useState(''), [stage, setStage] = useState('all')
  const { data: leads, error, reload } = usePoll(() => api<CrmLead[]>(`/crm/leads?${new URLSearchParams({ ...(q ? { q } : {}), ...(stage !== 'all' ? { stage } : {}) })}`), [q, stage], () => true)
  const { data: sum, reload: reloadSum } = usePoll(() => api<{ stages: Record<string, number>; customers: number; leads: number }>('/crm/summary'), [], () => true)
  const { data: customers, reload: reloadCust } = usePoll(() => api<Customer[]>('/customers'), [])
  if (!leads || !sum) return error ? <ErrorState message={error} onRetry={reload} /> : <Skeleton className="h-64" />

  return (
    <div className="grid gap-5">
      <PageHeader title="CRM" description={`${sum.leads} leads and ${sum.customers} customers. Drag a lead card to change its stage.`}
        actions={<><a className={buttonVariants({ variant: 'outline' })} href="/api/crm/export.csv"><Download />Export leads</a><AddLead onDone={() => { reload(); reloadSum() }} /></>} />
      <Tabs defaultValue="pipeline">
        <TabsList><TabsTrigger value="pipeline">Pipeline</TabsTrigger><TabsTrigger value="leads">All leads</TabsTrigger><TabsTrigger value="customers">Customers ({sum.customers})</TabsTrigger></TabsList>

        <TabsContent value="pipeline" className="grid gap-2 pt-4">
          <PipelineBoard leads={leads} onChanged={() => { reload(); reloadSum(); reloadCust() }} />
          {(sum.stages.unsubscribed ?? 0) > 0 && <p className="text-xs text-muted-foreground">{sum.stages.unsubscribed} unsubscribed lead(s) are hidden from the board. Find them in All leads.</p>}
        </TabsContent>

        <TabsContent value="leads" className="grid gap-3 pt-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative max-w-xs flex-1"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input className="pl-8" placeholder="Search name, email, phone, website" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <Pick className="w-44" value={stage} onChange={setStage} options={[{ value: 'all', label: 'All stages' }, ...STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] }))]} />
          </div>
          <Card className="overflow-hidden p-0"><Table>
            <TableHeader><TableRow><TableHead>Company</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead><TableHead>Stage</TableHead><TableHead>Service</TableHead><TableHead>Fit</TableHead></TableRow></TableHeader>
            <TableBody>
              {leads.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No leads found.</TableCell></TableRow>}
              {leads.map((l) => (
                <TableRow key={l.id} className="cursor-pointer" onClick={() => navigate(`/lead/${l.id}`)}>
                  <TableCell><div className="flex items-center gap-1.5 font-medium">{l.company || l.domain}{l.warm ? <Flame className="size-3.5 text-orange-500" /> : null}</div><div className="text-xs text-muted-foreground">{l.domain}</div></TableCell>
                  <TableCell className="text-sm">{l.contact_email || <span className="text-muted-foreground">—</span>}{l.emails_found > 1 && <span className="ml-1 text-xs text-muted-foreground">+{l.emails_found - 1}</span>}</TableCell>
                  <TableCell className="text-sm">{l.contact_phone || <span className="text-muted-foreground">—</span>}{l.phones_found > 1 && <span className="ml-1 text-xs text-muted-foreground">+{l.phones_found - 1}</span>}</TableCell>
                  <TableCell><Badge variant="outline">{STAGE_LABEL[l.stage]}</Badge></TableCell>
                  <TableCell>{l.service && l.service !== 'None' ? l.service : '—'}</TableCell><TableCell className="tabular-nums">{l.fit_score ?? '—'}</TableCell>
                </TableRow>))}
            </TableBody></Table></Card>
        </TabsContent>

        <TabsContent value="customers" className="grid gap-3 pt-4">
          <div className="flex gap-2"><AddCustomer onDone={() => { reloadCust(); reloadSum() }} /><a className={buttonVariants({ variant: 'outline' })} href="/api/crm/export.csv?type=customers"><Download />Export customers</a></div>
          <Card className="overflow-hidden p-0"><Table>
            <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Contact</TableHead><TableHead>Plan</TableHead><TableHead>Since</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
            <TableBody>
              {(customers ?? []).length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No customers yet. Convert a lead, or add one.</TableCell></TableRow>}
              {(customers ?? []).map((c) => (
                <TableRow key={c.id}>
                  <TableCell><div className="font-medium">{c.name || c.domain || c.email}</div><div className="text-xs text-muted-foreground">{c.domain}</div></TableCell>
                  <TableCell className="text-sm">{c.contact_name && <div>{c.contact_name}</div>}<div className="text-muted-foreground">{[c.email, c.phone].filter(Boolean).join(' · ') || '—'}</div></TableCell>
                  <TableCell className="text-sm">{c.plan || '—'}{c.value && <div className="text-xs text-muted-foreground">{c.value}</div>}</TableCell>
                  <TableCell className="text-sm">{c.since || '—'}</TableCell>
                  <TableCell><Button size="icon" variant="ghost" aria-label="Delete customer" onClick={async () => { if (await confirm({ title: `Remove ${c.name || c.domain || c.email}?`, destructive: true, confirmText: 'Remove customer', description: 'They will no longer be flagged as warm when they appear as leads. The lead record and its history are kept.' })) { try { await api(`/customers/${c.id}`, { method: 'DELETE' }); toast.success('Customer removed'); reloadCust(); reloadSum() } catch (e) { toast.error((e as Error).message) } } }}><Trash2 /></Button></TableCell>
                </TableRow>))}
            </TableBody></Table></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
