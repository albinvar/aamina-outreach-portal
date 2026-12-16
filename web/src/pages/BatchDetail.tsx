import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Download, Flame, RotateCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, type Lead } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import { useConfirm } from '@/components/Confirm'
import ErrorState from '@/components/ErrorState'
import PageHeader from '@/components/PageHeader'
import { navigate } from '@/lib/router'

type Data = { batch: { id: number; name: string }; leads: Lead[] }
const busy = (s: string) => ['queued', 'crawling', 'auditing', 'analyzing', 'writing'].includes(s)

export function StatusBadge({ s }: { s: Lead['status'] }) {
  if (s === 'ready') return <Badge variant="secondary">Ready</Badge>
  if (s === 'failed') return <Badge variant="destructive">Failed</Badge>
  return <Badge variant="outline" className="capitalize">{s}…</Badge>
}
export function ReviewBadge({ r }: { r: Lead['review'] }) {
  if (r === 'approved') return <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Approved</Badge>
  if (r === 'rejected') return <Badge variant="destructive">Rejected</Badge>
  return <Badge variant="outline">Pending</Badge>
}

type Key = 'company' | 'fit_score' | 'service' | 'status' | 'review'
export default function BatchDetail({ id }: { id: number }) {
  const confirm = useConfirm()
  const { data, error, reload } = usePoll(() => api<Data>(`/batches/${id}`), [id], (d) => d.leads.some((l) => busy(l.status)))
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'fit_score', dir: -1 })
  const [filter, setFilter] = useState('all')

  const rows = useMemo(() => {
    if (!data) return []
    const f = data.leads.filter((l) => filter === 'all' ? true : filter === 'warm' ? l.warm : l.review === filter)
    return [...f].sort((a, b) => {
      const av = a[sort.key] ?? (sort.key === 'fit_score' ? -1 : ''), bv = b[sort.key] ?? (sort.key === 'fit_score' ? -1 : '')
      const c = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
      return c * sort.dir || b.warm - a.warm
    })
  }, [data, sort, filter])

  if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <Skeleton className="h-64" />
  const total = data.leads.length, done = data.leads.filter((l) => !busy(l.status)).length
  const failed = data.leads.filter((l) => l.status === 'failed').length

  const th = (key: Key, label: string) => (
    <TableHead>
      <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : -1 }))}>
        {label}{sort.key === key ? (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}
      </button>
    </TableHead>
  )
  const run = async (failedOnly: boolean) => {
    const ok = await confirm({ title: `Retry ${failed} failed website${failed > 1 ? 's' : ''}?`, description: 'Each one is crawled and researched again. This uses Firecrawl and AI credits.', confirmText: 'Retry' })
    if (!ok) return
    try { await api(`/batches/${id}/run`, { body: { failedOnly } }); toast.success('Queued'); reload() } catch (e) { toast.error((e as Error).message) }
  }

  return (
    <div className="grid gap-5">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={() => navigate('/')}><ArrowLeft />Batches</Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PageHeader title={data.batch.name} />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filter} onValueChange={(v) => setFilter(v ?? 'all')}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All leads</SelectItem><SelectItem value="warm">Warm (customers)</SelectItem>
                <SelectItem value="pending">Pending review</SelectItem><SelectItem value="approved">Approved</SelectItem><SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            {failed > 0 && <Button variant="outline" onClick={() => run(true)}><RotateCw />Retry failed ({failed})</Button>}
            <a className={buttonVariants()} href={`/api/batches/${id}/pdfs.zip`}><Download />All PDFs (.zip)</a>
            <a className={buttonVariants({ variant: 'outline' })} href={`/api/batches/${id}/export.csv?approved=1`}><Download />Export approved</a>
            <a className={buttonVariants({ variant: 'outline' })} href={`/api/batches/${id}/export.csv`}><Download />Export all</a>
          </div>
        </div>
        <div className="mt-3 grid gap-1.5"><Progress value={total ? (done / total) * 100 : 0} />
          <p className="text-xs text-muted-foreground">{done}/{total} processed{done < total && ' · the AI agent works through sites one by one'}</p></div>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader><TableRow>
            {th('company', 'Company')}{th('fit_score', 'Fit')}{th('service', 'Matched service')}{th('status', 'Status')}{th('review', 'Review')}
          </TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No leads match this filter.</TableCell></TableRow>}
            {rows.map((l) => (
              <TableRow key={l.id} className="cursor-pointer" onClick={() => navigate(`/lead/${l.id}`)}>
                <TableCell>
                  <div className="flex items-center gap-2 font-medium">{l.company || l.domain}
                    {l.warm ? <Badge variant="outline" className="gap-1 border-orange-400 text-orange-600"><Flame className="size-3" />Warm</Badge> : null}</div>
                  <div className="text-xs text-muted-foreground">{[l.domain, l.contact_email, l.contact_phone].filter(Boolean).join(' · ')}</div>
                </TableCell>
                <TableCell className="tabular-nums">{l.fit_score ?? '—'}</TableCell>
                <TableCell>{l.service && l.service !== 'None' ? l.service : <span className="text-muted-foreground">{l.service ? 'No match' : '—'}</span>}</TableCell>
                <TableCell><StatusBadge s={l.status} />{l.step_note && <div className="mt-1 text-xs text-muted-foreground">{l.step_note}</div>}
                  {l.error && <div className="mt-1 max-w-xs truncate text-xs text-destructive" title={l.error}>{l.error}</div>}</TableCell>
                <TableCell>{l.email_subject ? <ReviewBadge r={l.review} /> : <span className="text-muted-foreground">—</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
