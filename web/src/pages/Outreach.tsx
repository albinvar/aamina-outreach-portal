import { useMemo } from 'react'
import { AlertTriangle, Inbox, Info } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, type Providers, type Touch } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import ErrorState from '@/components/ErrorState'
import PageHeader from '@/components/PageHeader'
import TouchCard from './TouchCard'
import ReviewDesk from './ReviewDesk'

export default function Outreach() {
  const { data, error, reload } = usePoll(() => api<Touch[]>('/outreach'), [], () => true)
  const { data: cfg } = usePoll(() => api<{ providers: Providers }>('/settings'), [])
  const lists = useMemo(() => {
    const t = data ?? []
    const last = new Map<number, number>()
    for (const x of t) last.set(x.lead_id, Math.max(last.get(x.lead_id) ?? 0, x.step))
    const waiting = (x: Touch) => x.status === 'sent' && last.get(x.lead_id) === x.step && ['none', 'opened', 'clicked'].includes(x.outcome) && x.outreach_state === 'active'
    return {
      approval: t.filter((x) => x.status === 'pending_approval'),
      ready: t.filter((x) => x.status === 'approved'),
      waiting: t.filter(waiting),
      history: t.filter((x) => !['pending_approval', 'approved'].includes(x.status) && !waiting(x)),
    }
  }, [data])
  const smtp = !!cfg?.providers.smtp
  const local = /localhost|127\.0\.0\.1/.test(cfg?.providers.publicUrl ?? '')

  const tab = (v: string, label: string, n: number) => <TabsTrigger value={v}>{label}{n > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{n}</span>}</TabsTrigger>
  const list = (items: Touch[], empty: string) => items.length === 0
    ? <Card><CardContent className="grid place-items-center gap-2 py-14 text-center"><Inbox className="size-7 text-muted-foreground" /><p className="text-sm text-muted-foreground">{empty}</p></CardContent></Card>
    : <div className="grid gap-4">{items.map((t) => <TouchCard key={`${t.id}-${t.status}-${t.outcome}`} t={t} smtp={smtp} onChange={reload} showLead />)}</div>

  if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <Skeleton className="h-64" />
  return (
    <div className="grid gap-5">
      <PageHeader title="Outreach" description="Every message waits here for a person to approve it. Nothing is sent automatically." />
      {!cfg ? null : cfg.providers.smtpTest ? (
        <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900"><Info className="mt-0.5 size-4 shrink-0" />
          <span><b>Test mode.</b> Emails are delivered to a local test inbox, not to real recipients. Open it at <a className="underline" href="http://localhost:8025" target="_blank" rel="noreferrer noopener">localhost:8025</a>. Point the SMTP settings in <code>.env</code> at your company mail server to go live.</span></div>
      ) : <>
        {!smtp && <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>Sending from your company address is not set up. Add SMTP details to <code>.env</code>. Until then, approved emails open in your mail app and you mark them as sent.</span></div>}
        {local && <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span><code>PUBLIC_URL</code> is still localhost, so the WhatsApp click tracking and unsubscribe links in emails won't work for recipients. Set it to your deployed address before sending real email.</span></div>}
      </>}
      <Tabs defaultValue="approval">
        <TabsList>{tab('approval', 'Needs approval', lists.approval.length)}{tab('ready', 'Ready to send', lists.ready.length)}{tab('waiting', 'Waiting for outcome', lists.waiting.length)}{tab('history', 'History', 0)}</TabsList>
        <TabsContent value="approval" className="pt-4"><ReviewDesk items={lists.approval} smtp={smtp} onChange={reload} empty="Nothing is waiting for approval. Follow-ups appear here when they are due." /></TabsContent>
        <TabsContent value="ready" className="pt-4"><ReviewDesk items={lists.ready} smtp={smtp} onChange={reload} empty="No approved messages are waiting to be sent." /></TabsContent>
        <TabsContent value="waiting" className="pt-4">{list(lists.waiting, 'Nothing sent and waiting. Log opens, clicks and replies here after sending.')}</TabsContent>
        <TabsContent value="history" className="pt-4">{list(lists.history, 'No history yet.')}</TabsContent>
      </Tabs>
    </div>
  )
}
