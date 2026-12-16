import { Fragment } from 'react'
import { Download } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { AuditItem, Lead } from '@/lib/api'
import { cn } from '@/lib/utils'

const color = { pass: '', issue: 'text-red-600', manual: 'text-muted-foreground italic' } as const

export default function AuditReport({ lead }: { lead: Lead }) {
  const items = lead.audit?.items
  if (!items) return <p className="text-sm text-muted-foreground">No audit yet. Re-run research to generate the 33-point audit.</p>
  const issues = items.filter((i) => i.status === 'issue').length, manual = items.filter((i) => i.status === 'manual').length
  const sections: [string, AuditItem[]][] = []
  for (const it of items) {
    const last = sections[sections.length - 1]
    if (last && last[0] === it.section) last[1].push(it); else sections.push([it.section, [it]])
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground"><b className="text-red-600">{issues} issues</b> found · {items.length - issues - manual} passed · {manual} need a manual check or paid tool</p>
        <div className="flex gap-2"><a className={buttonVariants()} href={`/api/leads/${lead.id}/audit.pdf`}><Download />Download PDF</a><a className={buttonVariants({ variant: 'outline' })} href={`/api/leads/${lead.id}/audit.xlsx`}><Download />Excel</a></div>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="bg-[#38761d] py-3 text-center text-xl text-white">Basic Website Audit</div>
        <div className="border-b py-1 text-center text-sm text-blue-700">{lead.website}</div>
        <table className="w-full text-sm">
          <thead><tr className="bg-[#38761d] text-left text-white"><th className="w-12 px-3 py-1.5">No</th><th className="px-3">Task</th><th className="px-3">Status</th><th className="px-3">Comments</th></tr></thead>
          <tbody>
            {sections.map(([sec, rows]) => (
              <Fragment key={sec}>
                {sec !== 'Measurement' && <tr key={sec}><td colSpan={4} className="bg-[#38761d] py-1.5 text-center font-semibold text-white">{sec}</td></tr>}
                {rows.map((r) => (
                  <tr key={r.no} className="border-b align-top">
                    <td className="px-3 py-1.5 text-center">{r.no}</td><td className="px-3 py-1.5">{r.task}</td>
                    <td className={cn('px-3 py-1.5', color[r.status])}>{r.value}</td><td className="px-3 py-1.5 text-muted-foreground">{r.comment}</td>
                  </tr>))}
              </Fragment>))}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-muted-foreground">Red = problem found. Grey italic = could not be verified automatically. Page-source checks cover the home page only.</p>
    </div>
  )
}
