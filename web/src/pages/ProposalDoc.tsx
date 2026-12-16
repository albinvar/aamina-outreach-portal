import { Download, Printer } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Lead } from '@/lib/api'

const find = (lead: Lead, no: number) => lead.audit?.items.find((i) => i.no === no)
const val = (lead: Lead, no: number) => { const i = find(lead, no); return i && i.status !== 'manual' ? i.value : 'To be verified' }

export default function ProposalDoc({ lead }: { lead: Lead }) {
  const t = lead.template, p = lead.proposal
  if (!t) return null
  if (!p) return <p className="text-sm text-muted-foreground">A proposal is generated automatically when the matched service is SEO. This lead matched: {lead.service || 'none'}.</p>
  const c = t.company, pr = t.proposal, name = lead.company || lead.domain
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const findings: [string, string][] = [
    ['Domain authority / backlinks', `${val(lead, 30)} / ${val(lead, 32)}`],
    ['Mobile / desktop performance', `${val(lead, 27)} / ${val(lead, 28)}`],
    ['Page loading time / size', `${val(lead, 25)} / ${val(lead, 26)}`],
    ['On-page SEO', [find(lead, 8), find(lead, 9)].filter((i) => i?.status === 'issue').map((i) => i!.comment).join('. ') || 'No major issues found'],
    ['Image SEO', find(lead, 23)?.status === 'issue' ? find(lead, 23)!.comment : 'No missing alt text found'],
    ['Technical issues', [10, 6, 18, 13].map((n) => find(lead, n)).filter((i) => i?.status === 'issue').map((i) => i!.task).join(', ') || 'None flagged'],
    ['Measurement', [2, 3].map((n) => find(lead, n)).filter((i) => i?.status === 'issue').map((i) => i!.task).join(', ') ? `${[2, 3].map((n) => find(lead, n)).filter((i) => i?.status === 'issue').map((i) => i!.task).join(' and ')} not detected` : 'Tracking tags detected'],
  ]
  const H = ({ n, children }: { n: number; children: string }) => <h2 className="mt-6 mb-2 text-base font-bold text-red-600">{n}. {children}</h2>
  const th = 'bg-slate-900 px-3 py-2 text-left font-semibold text-white'
  return (
    <div className="grid gap-3">
      <div className="no-print flex justify-end gap-2"><a className={buttonVariants()} href={`/api/leads/${lead.id}/proposal.pdf`}><Download />Download PDF</a><Button variant="outline" onClick={() => window.print()}><Printer />Print</Button></div>
      <div id="print-area" className="rounded-lg border bg-white p-10 text-[13px] leading-relaxed text-slate-800 shadow-sm">
        <div className="mb-6 flex items-start justify-between border-b pb-4">
          <div className="text-2xl font-semibold tracking-tight text-slate-900">{c.name}</div>
          <div className="text-right text-xs text-slate-600">{c.address && <div className="max-w-60">{c.address}</div>}{c.phone && <div>{c.phone}</div>}{c.email && <div>{c.email}</div>}</div>
        </div>
        <h1 className="text-xl font-bold uppercase text-slate-900">SEO Proposal & Monthly Growth Strategy</h1>
        <p className="mt-2"><b>Client:</b> {name} &nbsp;|&nbsp; <b>Website:</b> {lead.domain}</p>
        <p><b>Prepared by:</b> {c.name} &nbsp;|&nbsp; <b>Date:</b> {date}</p>
        <table className="mt-4 w-full"><thead><tr><th className={th}>MONTHLY SEO PACKAGE</th><th className={th}>TARGET KEYWORDS</th><th className={th}>SERVICE BASIS</th></tr></thead>
          <tbody><tr><td className="px-3 py-2">{pr.price}</td><td className="px-3 py-2">{p.keywords.length} Keywords</td><td className="px-3 py-2">{pr.basis}</td></tr></tbody></table>

        <H n={1}>Objective</H><p>{p.objective}</p>
        <H n={2}>Key Findings From Website Audit</H>
        <table className="w-full"><thead><tr><th className={th}>Area</th><th className={th}>Audit finding</th></tr></thead>
          <tbody>{findings.map(([a, f], i) => <tr key={a} className={i % 2 ? 'bg-slate-50' : ''}><td className="px-3 py-2">{a}</td><td className="px-3 py-2">{f}</td></tr>)}</tbody></table>
        <p className="mt-1 text-xs text-slate-500">All audit findings will be rechecked before fixes; some items may need hosting or developer access.</p>

        <H n={3}>{`Target Keyword Plan (${p.keywords.length} Keywords)`}</H>
        <div className="grid grid-cols-2 gap-x-8">{p.keywords.map((k, i) => <div key={i} className={`flex gap-4 px-3 py-1.5 ${Math.floor(i / 2) % 2 ? 'bg-slate-50' : ''}`}><span className="w-5 text-slate-500">{i + 1}</span>{k}</div>)}</div>
        <p className="mt-1 text-xs text-slate-500">Final keyword selection is subject to product relevance, search intent, search volume, competitiveness and ranking validation.</p>

        <H n={4}>Monthly SEO Scope</H>
        {pr.scope.map((s) => <p key={s.title} className="mb-2"><b>{s.title}:</b> {s.text}</p>)}
        <H n={5}>Monthly Deliverables</H>
        <table className="w-full"><thead><tr><th className={th}>Service</th><th className={th}>Monthly quantity / scope</th></tr></thead>
          <tbody>{pr.deliverables.map(([a, b], i) => <tr key={a} className={i % 2 ? 'bg-slate-50' : ''}><td className="px-3 py-2">{a}</td><td className="px-3 py-2">{b}</td></tr>)}</tbody></table>
        <H n={6}>Ongoing Growth Process</H><p>{pr.process}</p>
        <H n={7}>Pricing and Terms</H>
        <table className="w-full"><thead><tr><th className={th}>Package</th><th className={th}>Investment</th></tr></thead>
          <tbody><tr><td className="px-3 py-2">{pr.packageName}</td><td className="px-3 py-2">{pr.price}</td></tr></tbody></table>
        {pr.terms.map((x, i) => <p key={i} className="mt-2">{x}</p>)}
        <H n={8}>Conclusion</H><p>{p.conclusion}</p>
        <p className="mt-4 font-bold">Prepared by {c.name}</p><p>{pr.preparedBy}</p>
      </div>
    </div>
  )
}
