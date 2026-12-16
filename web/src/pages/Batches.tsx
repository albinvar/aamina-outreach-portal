import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { FileSpreadsheet, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Batch } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import { useConfirm } from '@/components/Confirm'
import ErrorState from '@/components/ErrorState'
import PageHeader from '@/components/PageHeader'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { navigate } from '@/lib/router'

export default function Batches() {
  const confirm = useConfirm()
  const { data, error, reload } = usePoll(() => api<Batch[]>('/batches'), [], (b) => b.some((x) => x.ready + x.failed < x.total))
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [name, setName] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const upload = async () => {
    const f = file.current?.files?.[0]
    if (!f) return toast.error('Choose an Excel or CSV file')
    if (!/\.(xlsx|csv)$/i.test(f.name)) return toast.error('Only .xlsx or .csv files are supported')
    if (f.size > 5 * 1024 * 1024) return toast.error('File is too large (max 5 MB)')
    const form = new FormData(); form.append('file', f); form.append('name', name)
    setBusy(true)
    try {
      const r = await api<{ id: number; count: number }>('/batches', { form })
      toast.success(`Imported ${r.count} websites. Research started.`)
      setOpen(false); setName(''); navigate(`/batch/${r.id}`)
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const remove = async (b: Batch) => {
    const ok = await confirm({
      title: `Delete "${b.name}"?`, destructive: true, confirmText: 'Delete batch', requireText: b.approved + b.total > 5 ? 'delete' : undefined,
      description: 'This permanently deletes the batch with its research, audits, proposals, drafted emails, outreach history and CRM notes. Customers you converted are kept. This cannot be undone.',
      details: [['Websites', String(b.total)], ['Approved emails', String(b.approved)]],
    })
    if (!ok) return
    try { await api(`/batches/${b.id}`, { method: 'DELETE' }); toast.success('Batch deleted'); reload() } catch (e) { toast.error((e as Error).message) }
  }

  return (
    <div className="grid gap-7">
      <PageHeader title="Batches" description="Upload a sheet of websites. Each one is crawled, audited, researched and drafted, then waits for your approval."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="lg" />}><Plus />New batch</DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New batch</DialogTitle>
                <DialogDescription>Excel (.xlsx) or CSV with columns: <b>Website</b>, Company, Contact Name, Email, Phone. Up to 100 rows.</DialogDescription></DialogHeader>
              <div className="grid gap-4">
                <div className="grid gap-2"><Label htmlFor="bn">Batch name</Label><Input id="bn" placeholder="e.g. December dental clinics" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="bf">File</Label><Input id="bf" ref={file} type="file" accept=".xlsx,.csv" /></div>
              </div>
              <DialogFooter><Button onClick={upload} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Upload and start research</Button></DialogFooter>
            </DialogContent>
          </Dialog>} />

      {!data ? (error ? <ErrorState message={error} onRetry={reload} /> : <Skeleton className="h-40" />) : data.length === 0 ? (
        <Card><CardContent className="grid place-items-center gap-3 py-20 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-muted"><FileSpreadsheet className="size-6 text-muted-foreground" /></span>
          <div><p className="font-medium">No batches yet</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">Upload a spreadsheet of target websites. You will get a research report, an audit and a drafted email for each one.</p></div>
          <Button onClick={() => setOpen(true)}><Plus />New batch</Button>
        </CardContent></Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="pl-5">Batch</TableHead><TableHead className="w-[28%]">Progress</TableHead><TableHead>Approved</TableHead><TableHead>Created</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
            <TableBody>
              {data.map((b) => {
                const done = b.ready + b.failed, pct = b.total ? (done / b.total) * 100 : 0, working = done < b.total
                return (
                  <TableRow key={b.id} className="h-16 cursor-pointer" onClick={() => navigate(`/batch/${b.id}`)}>
                    <TableCell className="pl-5"><div className="font-medium">{b.name}</div><div className="text-xs text-muted-foreground">{b.total} website{b.total === 1 ? '' : 's'}</div></TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3"><Progress value={pct} className="h-1.5 flex-1" />
                        <span className={`w-24 text-xs ${working ? 'text-foreground' : 'text-muted-foreground'}`}>{working ? `${done}/${b.total} working…` : b.failed ? `${b.failed} failed` : 'Done'}</span></div>
                    </TableCell>
                    <TableCell className="tabular-nums">{b.approved}<span className="text-muted-foreground"> / {b.total}</span></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{new Date(b.created_at + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</TableCell>
                    <TableCell><Button variant="ghost" size="icon" aria-label={`Delete ${b.name}`} onClick={(e) => { e.stopPropagation(); remove(b) }}><Trash2 /></Button></TableCell>
                  </TableRow>)
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
