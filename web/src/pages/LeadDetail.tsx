import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Check, ExternalLink, Flame, Loader2, RotateCw, Sparkles, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import AuditReport from './AuditReport'
import OutreachTab from './OutreachTab'
import CrmTab from './CrmTab'
import ProposalDoc from './ProposalDoc'
import { api, type Lead } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import { useConfirm } from '@/components/Confirm'
import EmailEditor from '@/components/EmailEditor'
import ErrorState from '@/components/ErrorState'
import { navigate } from '@/lib/router'
import { ReviewBadge, StatusBadge } from './BatchDetail'

const busy = (s: string) => ['queued', 'crawling', 'auditing', 'analyzing', 'writing'].includes(s)
const sev: Record<string, string> = { high: 'bg-red-100 text-red-800', medium: 'bg-amber-100 text-amber-800', low: 'bg-slate-100 text-slate-700' }

export default function LeadDetail({ id }: { id: number }) {
  const confirm = useConfirm()
  const { data: lead, error, reload } = usePoll(() => api<Lead & { batch_id: number }>(`/leads/${id}`), [id], (l) => busy(l.status))
  const [draft, setDraft] = useState<{ subject: string; body: string } | null>(null), [instr, setInstr] = useState(''), [working, setWorking] = useState('')
  const serverSubject = lead?.email_subject ?? '', serverBody = lead?.email_body ?? ''
  const subject = draft?.subject ?? serverSubject, body = draft?.body ?? serverBody   // the server's draft is shown unless you typed something
  const dirty = !!lead && draft !== null && (draft.subject !== serverSubject || draft.body !== serverBody)
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    addEventListener('beforeunload', h)
    return () => removeEventListener('beforeunload', h)
  }, [dirty])
  if (!lead) return error ? <ErrorState message={error} onRetry={reload} /> : <Skeleton className="h-64" />
  const r = lead.report

  const act = async (name: string, fn: () => Promise<unknown>, ok?: string) => {
    setWorking(name)
    try { await fn(); await reload(); if (ok) toast.success(ok) } catch (e) { toast.error((e as Error).message) } finally { setWorking('') }
  }
  const save = () => api(`/leads/${id}`, { method: 'PATCH', body: { email_subject: subject, email_body: body } })
  const review = (decision: string) => act(decision, async () => { if (dirty) { await save(); setDraft(null) } await api(`/leads/${id}/review`, { body: { decision } }) }, decision === 'approved' ? 'Approved' : 'Rejected')

  return (
    <div className="grid gap-5">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={async () => { if (dirty && !(await confirm({ title: 'Discard unsaved changes?', description: 'You edited the email but have not saved or approved it.', confirmText: 'Discard', destructive: true }))) return; navigate(`/batch/${lead.batch_id}`) }}><ArrowLeft />Back to batch</Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{lead.company || lead.domain}</h1>
          <StatusBadge s={lead.status} />
          {lead.warm ? <Badge variant="outline" className="gap-1 border-orange-400 text-orange-600"><Flame className="size-3" />Existing customer</Badge> : null}
          <a href={lead.website} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">{lead.domain}<ExternalLink className="size-3" /></a>
          <Button variant="outline" size="sm" className="ml-auto" disabled={busy(lead.status)} onClick={async () => { if (lead.email_body && !(await confirm({ title: 'Re-run research for this lead?', description: 'The research, audit, proposal and email draft are replaced with new ones, and any approval of the first email is reset. Messages already sent are not affected. This uses Firecrawl and AI credits.', confirmText: 'Re-run', destructive: true }))) return; act('rerun', () => api(`/leads/${id}/rerun`, { method: 'POST' }), 'Re-running research') }}><RotateCw />Re-run research</Button>
        </div>
        {lead.contact_name || lead.contact_email || lead.contact_phone ? <p className="mt-1 text-sm text-muted-foreground">{[lead.contact_name, lead.contact_email, lead.contact_phone].filter(Boolean).join(' · ')}</p> : null}
      </div>

      {busy(lead.status) && <Card><CardContent className="flex items-center gap-3 py-4 text-sm"><Loader2 className="size-4 animate-spin" />{lead.step_note || 'Queued'}</CardContent></Card>}
      {lead.status === 'failed' && <Card className="border-destructive"><CardContent className="py-4 text-sm text-destructive">{lead.error}</CardContent></Card>}

      {(r || lead.audit) && (
      <Tabs defaultValue="research">
        <TabsList><TabsTrigger value="research">Research & email</TabsTrigger><TabsTrigger value="audit">Audit report</TabsTrigger><TabsTrigger value="proposal">Proposal</TabsTrigger><TabsTrigger value="outreach">Outreach</TabsTrigger><TabsTrigger value="crm">CRM & contacts</TabsTrigger></TabsList>
        <TabsContent value="audit" className="pt-4"><AuditReport lead={lead} /></TabsContent>
        <TabsContent value="proposal" className="pt-4"><ProposalDoc lead={lead} /></TabsContent>
        <TabsContent value="outreach" className="pt-4"><OutreachTab lead={lead} /></TabsContent>
        <TabsContent value="crm" className="pt-4"><CrmTab lead={lead} onChange={reload} /></TabsContent>
        <TabsContent value="research" className="pt-4">
      {r && (
        <div className="grid gap-5">
          <Card>
            <CardHeader><CardTitle>Research report</CardTitle><CardDescription>{r.summary}</CardDescription></CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <div><h3 className="font-medium">What they sell</h3><p className="text-muted-foreground">{r.what_they_sell}</p></div>
              <div><h3 className="font-medium">Who buys</h3><p className="text-muted-foreground">{r.who_buys}</p></div>
              <div><h3 className="mb-2 font-medium">Problems found</h3>
                {r.problems.length === 0 ? <p className="text-muted-foreground">No clear, visible problems.</p> : (
                  <ul className="grid gap-2">{r.problems.map((p, i) => (
                    <li key={i} className="rounded-md border p-3"><div className="flex items-center gap-2 font-medium">{p.issue}
                      {p.severity && <span className={`rounded px-1.5 py-0.5 text-xs ${sev[p.severity] ?? ''}`}>{p.severity}</span>}</div>
                      <p className="mt-1 text-muted-foreground">{p.evidence}</p></li>))}</ul>)}
              </div>
              <div className="rounded-md bg-muted p-3"><div className="flex items-center justify-between"><h3 className="font-medium">Matched service: {r.matched_service}</h3>
                <Badge variant="secondary">Fit {r.fit_score}/100</Badge></div>
                {r.matched_problem && <p className="mt-1">Fixes: {r.matched_problem}</p>}<p className="mt-1 text-muted-foreground">{r.rationale}</p></div>
              {lead.pages && lead.pages.length > 0 && <div><h3 className="mb-1 font-medium">Pages read</h3>
                <ul className="text-xs text-muted-foreground">{lead.pages.map((p) => <li key={p.url} className="truncate">{p.url}</li>)}</ul></div>}
            </CardContent>
          </Card>

          <Card className="order-first">
            <CardHeader><div className="flex items-center justify-between"><CardTitle>Email draft</CardTitle>{lead.email_body && <ReviewBadge r={lead.review} />}</div>
              <CardDescription>Edit freely, or ask the AI to refine it, then approve or reject.</CardDescription></CardHeader>
            <CardContent className="grid gap-4">
              {!lead.email_body ? <p className="text-sm text-muted-foreground">No email was drafted because no real problem matched a service.</p> : <>
                <EmailEditor leadId={id} channel="email" subject={subject} body={body} saved={{ subject: lead.email_subject ?? '', body: lead.email_body ?? '' }}
                  onChange={(s, b) => setDraft({ subject: s, body: b })}
                  onSave={async (s, b) => { await api(`/leads/${id}`, { method: 'PATCH', body: { email_subject: s, email_body: b } }); await reload(); setDraft((cur) => (cur && cur.subject === s && cur.body === b ? null : cur)) }} />
                <div className="flex gap-2">
                  <Input placeholder="Refine: e.g. shorter, mention their menu page…" value={instr} onChange={(e) => setInstr(e.target.value)} />
                  <Button variant="outline" disabled={!!working} onClick={async () => { if (dirty && !(await confirm({ title: 'Replace your edits?', description: 'Refining redrafts the email and discards your unsaved edits.', confirmText: 'Redraft', destructive: true }))) return; act('regen', () => api(`/leads/${id}/regenerate`, { body: { instruction: instr } }), 'Redrafted').then(() => { setInstr(''); setDraft(null) }) }}>
                    {working === 'regen' ? <Loader2 className="animate-spin" /> : <Sparkles />}Refine</Button>
                </div>
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={!!working} onClick={() => review('approved')}><Check />Approve</Button>
                  <Button variant="destructive" disabled={!!working} onClick={() => review('rejected')}><X />Reject</Button>
                </div>
              </>}
            </CardContent>
          </Card>
        </div>
      )}
        </TabsContent>
      </Tabs>
      )}
    </div>
  )
}
