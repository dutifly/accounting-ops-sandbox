import { SiteIcon } from './SiteIcon'
import { xeroPath } from '../server/pages.mjs'
import type { MouseEventHandler } from 'react'
import type { AppId } from '../contract'

export const apps: { id: AppId; name: string; short?: string; description: string }[] = [
  { id: 'stripe', name: 'Payments', description: 'Payments & payouts' },
  { id: 'shopify', name: 'Store Admin', description: 'Orders, returns & payouts' },
  { id: 'shipstation', name: 'Shipping Desk', description: 'Labels & fulfillment sync' },
  { id: 'quickbooks', name: 'Cloud Accounting Ledger', short: 'Cloud Ledger', description: 'Bills, expenses, deposits & reports' },
  { id: 'xero', name: 'Business Books', description: 'Business overview, invoices & banking' },
  { id: 'bank', name: 'Online banking', short: 'Bank', description: 'Business checking' },
  { id: 'gmail', name: 'Work Webmail', description: 'Support & bookkeeping mail' },
  { id: 'sheets', name: 'Work Sheets', description: 'Team spreadsheets' },
]

export function startPath(id: AppId, embedded=false) {
  const search = embedded ? '?embedded=1' : ''
  if (id === 'xero') return xeroPath(true, 'dashboard', search)
  const page = id === 'quickbooks' ? '/quickbooks/expenses'
    : id === 'stripe' ? '/stripe/payouts'
    : id === 'gmail' ? '/gmail/inbox'
    : id === 'shipstation' ? '/shipstation/labels'
    : '/' + id
  return page + search
}

function PineMark() {
  return <svg aria-hidden="true" width="25" height="22" viewBox="0 0 30 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <path d="m3 21 9-17 5 9 4-6 7 14H3Z"/><path d="M12 21 17 13M8.3 11l4 2 2-4"/>
  </svg>
}

function Landscape() {
  return <svg className="pt-hills" viewBox="0 0 900 360" fill="none" aria-hidden="true">
    <defs>
      <path id="pt-fir" d="M0 0-6 15-3 14-10 25-6 24-14 36-9 35-18 51-13 49-22 65-3 62-2 72H2L3 62 22 65 13 49 18 51 9 35 14 36 6 24 10 25 3 14 6 15Z"/>
    </defs>
    <circle cx="566" cy="145" r="80" fill="#f5ab60"/>
    <g stroke="#f6efe0" strokeWidth="3" strokeLinecap="round">
      <path d="M488 172h156M496 184h140M513 196h106"/>
    </g>
    <g stroke="#586b51" strokeWidth="2.2" strokeLinecap="round">
      <path d="M395 112q7 0 11 6 5-7 13-7m-61 15q6 0 9 4 4-5 9-5m75-37q5 0 9 5 4-6 10-6"/>
    </g>
    <path fill="#dbcfb4" d="M28 360 30 319 171 270 274 220 313 216 408 163 458 197 489 186 561 227 599 218 730 136 760 151 800 129 900 169V360Z"/>
    <path fill="#acb8a1" d="m135 360 130-85 54-18 89-50 46 12 27-5 77 31 68-51 37-9 17-18 56 8 164-91v276Z"/>
    <path fill="#819c83" d="m142 360 181-72 53-33 31-6 77-27 84 33 87-15 81-51 57-9 107-47v227Z"/>
    <path fill="#597e6b" d="m0 360 182-51 146-56 38 9 39-9 121 36 104-14 92-41 88-22L900 169v191Z"/>
    <path fill="#b6cebd" d="M348 279q121-10 261-8l-111 10 119 6-134 10 51 13-216 5Z"/>
    <path stroke="#f7e6c4" strokeWidth="2" d="M417 286h83m-155 13h107m52-22h20"/>
    <g fill="#345f53">
      <path d="M0 331Q278 211 556 331L661 360H0Z"/>
      {Array.from({ length: 60 }, (_, i) => {
        const x = i * 8
        const y = 271 + ((x - 278) ** 2) / 1290
        const scale = .12 + .26 * (1 + Math.cos(i * 21)) / 2
        return <use key={i} href="#pt-fir" transform={'translate(' + x + ' ' + (y - 66 * scale) + ') scale(' + scale + ')'}/>
      })}
    </g>
    <g fill="#184d42">
      <path d="M229 360 452 323 900 216V360Z"/>
      {Array.from({ length: 52 }, (_, i) => {
        const x = 452 + i * 9
        const y = 323 - i * 2.15
        const scale = .32 + i * .013 + .2 * Math.cos(i * 15)
        return <use key={i} href="#pt-fir" transform={'translate(' + x + ' ' + (y - scale * 60) + ') scale(' + scale + ')'}/>
      })}
    </g>
    <g fill="#0c352f">
      <path d="M454 360q145-44 289-58l157-40v98Z"/>
      {[[642, 227, 1.4], [707, 166, 2.2], [752, 205, 1.75], [789, 104, 3.15], [853, 34, 4.1], [894, 133, 2.6]].map(([x, y, s]) =>
        <use key={x} href="#pt-fir" transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}/>
      )}
    </g>
  </svg>
}

export default function Home({ navigate, embedded, onReset }: { navigate: MouseEventHandler<HTMLAnchorElement>; embedded: boolean; onReset?: () => void }) {
  return <main className="pt-home">
    <div className="pt-page">
      <div className="pt-banner">
        <Landscape/>
        <div className="pt-title">
          <div className="pt-eyebrow"><PineMark/> Outdoor Equipment · Simulation</div>
          <h1>Pine &amp; Trail</h1>
          <div className="pt-date">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>
            </svg>
            Austin, TX <span/> <time dateTime="2026-12-11">Friday, December 11, 2026</time>
          </div>
        </div>
      </div>
      <div className="pt-apps-heading">
        <h2>Company apps</h2>
        {!embedded && window.self === window.top && <a className="pt-open-desktop" href="/?app=desktop">
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
            <rect x="2" y="3.5" width="20" height="14" rx="2"/><path d="M12 18v3m-4 0h8"/>
          </svg>
          Open Desktop
        </a>}
      </div>
      <nav className="pt-apps" aria-label="Company apps">
        {apps.map(app => <a key={app.id} href={startPath(app.id, embedded)} onClick={navigate}>
          <SiteIcon id={app.id}/>
          <svg className="pt-arrow" aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 18 18 6M6 6h12v12"/>
          </svg>
          <div><strong>{app.name}</strong><span>{app.description}</span></div>
        </a>)}
      </nav>
      <a href={embedded ? '/?app=accounting&embedded=1' : '/?app=accounting'} className="pt-firm-link">
        <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none" aria-hidden="true">
          <path d="M3 21h18M5 21V3h10v18m0-13h4v13M8 7h4M8 11h4M8 15h4"/>
        </svg>
        <div><strong>Oakridge Accounting Services</strong><span>Client directory · November close</span></div>
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><path d="M3 12h18m-7-7 7 7-7 7"/></svg>
      </a>
      {onReset && <p className="pt-caption">Use synthetic data only. <button type="button" onClick={onReset}>Reset workspace</button></p>}
    </div>
  </main>
}
