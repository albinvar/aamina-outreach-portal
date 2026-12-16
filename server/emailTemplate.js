import { marked } from 'marked'

/** Renders a Markdown draft into a clean, branded, table-based HTML email (inline CSS for mail clients). */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const safeColor = (c, fb) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : fb)

// Markdown: raw HTML is escaped, only safe link schemes are kept, images are dropped
marked.use({
  gfm: true, breaks: true,
  renderer: {
    html({ text }) { return esc(text) },
    image() { return '' },
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens)
      if (!/^(https?:|mailto:|tel:)/i.test(href || '')) return text
      return `<a href="${String(href).replace(/"/g, '%22')}">${text}</a>`
    },
  },
})

function styleHtml(html, accent) {
  const ink = '#1f2430'
  return html
    .replace(/<p>/g, `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${ink}">`)
    .replace(/<a href=/g, `<a style="color:${accent};text-decoration:underline" href=`)
    .replace(/<(ul|ol)>/g, `<$1 style="margin:0 0 16px;padding-left:22px;font-size:16px;line-height:1.6;color:${ink}">`)
    .replace(/<li>/g, '<li style="margin:0 0 6px">')
    .replace(/<h([1-3])>/g, (_, n) => `<h${n} style="margin:0 0 12px;font-size:${{ 1: 22, 2: 19, 3: 17 }[n]}px;line-height:1.3;color:#14161b">`)
    .replace(/<blockquote>/g, `<blockquote style="margin:0 0 16px;padding:2px 0 2px 14px;border-left:3px solid ${accent};color:#4b5263">`)
    .replace(/<hr>/g, '<hr style="border:0;border-top:1px solid #e6e8ee;margin:20px 0">')
    .replace(/<code>/g, '<code style="background:#f1f2f5;padding:1px 5px;border-radius:4px;font-size:14px">')
    .replace(/<strong>/g, '<strong style="font-weight:700">')
}

/** Markdown to a readable plain-text alternative */
export function mdToText(md) {
  return String(md)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+|mailto:[^)\s]+)\)/g, (_, t, u) => (t.trim() === u ? u : `${t} (${u})`))
    .replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,!?]|$)/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '').replace(/^>\s?/gm, '').replace(/`([^`]+)`/g, '$1')
}

/** Models sometimes wrap a whole message in quotation marks */
export const unquote = (v) => { let t = String(v ?? '').trim(); if (/^["\u201C]/.test(t) && /["\u201D]$/.test(t)) t = t.slice(1, -1).trim(); return t }

export function emailFooter(settings) {
  const wa = (settings.company.whatsapp || '').replace(/\D/g, '')
  const lines = []
  if (wa) lines.push(`Chat with us on WhatsApp: https://wa.me/${wa}`)
  lines.push('Not interested? Reply STOP and I will not email you again.')
  return '\n\n' + lines.join('\n')
}

export function renderEmail({ subject = '', body = '', settings }) {
  const brand = settings.emailBrand || {}
  const accent = safeColor(brand.accent, '#E11D2E')
  const c = settings.company
  const lines = String(body).replace(/\r/g, '').split('\n')

  let ctaUrl = '', unsubUrl = ''
  const rest = []
  for (const l of lines) {
    const wa = l.match(/^Chat with us on WhatsApp:\s*(https?:\/\/\S+)/i)
    const un = l.match(/^Not interested\?.*?(https?:\/\/\S+)\s*$/i)
    if (wa) ctaUrl = wa[1]
    else if (un) unsubUrl = un[1]
    else if (/^Not interested\?/i.test(l)) unsubUrl = unsubUrl || ''
    else rest.push(l)
  }
  const optOutText = /^Not interested\?/im.test(body)
  const mdBody = rest.join('\n').trim()
  const paras = styleHtml(marked.parse(mdBody, { async: false }), accent)
  const preheader = esc(mdToText(mdBody).replace(/\s+/g, ' ').slice(0, 110))

  const button = ctaUrl ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${accent};border-radius:8px">
      <a href="${esc(ctaUrl)}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${esc(brand.buttonLabel || 'Chat with us on WhatsApp')}</a>
    </td></tr></table>` : ''

  const sig = brand.signature !== false && (c.name || c.phone || c.email || c.address) ? `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e6e8ee;margin-top:8px"><tr><td style="padding-top:16px;font-size:13px;line-height:1.55;color:#5b6270">
      <strong style="color:#1f2430;font-size:14px">${esc(c.name)}</strong><br>
      ${[c.phone, c.email].filter(Boolean).map(esc).join(' &nbsp;|&nbsp; ')}${c.address ? `<br>${esc(c.address)}` : ''}
    </td></tr></table>` : ''

  const footer = optOutText ? `<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#8a90a0">Not interested? Reply STOP${unsubUrl ? ` or <a href="${esc(unsubUrl)}" style="color:#8a90a0;text-decoration:underline">unsubscribe</a>` : ''} and we won't email you again.</p>` : ''

  const header = brand.showHeader === false ? '' : `<tr><td style="padding:0"><div style="height:4px;background:${accent}"></div></td></tr>
    <tr><td style="padding:22px 36px 0;font-size:18px;font-weight:700;letter-spacing:-0.2px;color:#14161b">${esc(brand.logoText || c.name)}</td></tr>`

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f5f7;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
    ${header}
    <tr><td style="padding:24px 36px 32px">${paras}${button}${sig}${footer}</td></tr>
  </table>
</td></tr></table></body></html>`
  return { html, text: mdToText(body) }
}

/** Fills {{placeholders}} from a lead's research. */
export function fillTemplate(tpl, lead, settings) {
  const report = lead.report_json ? JSON.parse(lead.report_json) : {}
  const vars = {
    first_name: (lead.contact_name || '').trim().split(/\s+/)[0] || 'there',
    company: lead.company || lead.domain,
    domain: lead.domain,
    service: report.matched_service && report.matched_service !== 'None' ? report.matched_service : 'website growth',
    finding: String(report.hook || report.problems?.[0]?.issue || '').replace(/\s+$/, ''),
    sender: settings.company.senderName || settings.company.name,
  }
  const fill = (t) => String(t || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '')
  let body = fill(tpl.body).trim()
  if (!/Not interested\?/i.test(body)) body += emailFooter(settings)
  return { subject: fill(tpl.subject).slice(0, 200), body }
}

export const SEED_TEMPLATES = [
  { name: 'Intro: one finding', channel: 'email', subject: '{{company}}: one quick thing on your website',
    body: "Hi {{first_name}},\n\nI was looking at {{company}}'s website and noticed this: {{finding}}\n\nIt's a small fix, but it affects how customers find and trust you online. We help businesses like yours with {{service}}.\n\nWould you be open to a short chat? I can walk you through exactly what I found.\n\nBest,\n{{sender}}" },
  { name: 'No reply: new subject', channel: 'email', subject: 'A different idea for {{company}}',
    body: "Hi {{first_name}},\n\nI'll keep this short. When I reviewed {{domain}}, the main thing holding it back was this: {{finding}}\n\nFixing it usually takes a few days, not weeks. Happy to show you how.\n\nBest,\n{{sender}}" },
  { name: 'Opened: new angle', channel: 'email', subject: 'What I found on {{domain}}',
    body: "Hi {{first_name}},\n\nI put together a short audit of {{domain}}. The headline: {{finding}}\n\nI can send the full checklist if it's useful, no strings attached.\n\nBest,\n{{sender}}" },
  { name: 'Existing customer check-in', channel: 'email', subject: 'Something I spotted for {{company}}',
    body: "Hi {{first_name}},\n\nThanks for being a customer. While looking at {{domain}} I noticed {{finding}}\n\nWe can take care of it as part of {{service}}. Want me to send a quick plan?\n\nBest,\n{{sender}}" },
]
