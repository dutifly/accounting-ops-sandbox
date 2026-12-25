import type { AppId } from '../contract'

type SiteId = AppId | 'drive'
const marks: Record<SiteId, [string, string]> = {
  shopify: ['#24684b', 'M10 21l4-10h20l4 10c0 5-7 6-9 2-2 4-8 4-10 0-2 4-9 3-9-2Zm4 5v11h20V26M21 37v-7h6v7'],
  shipstation: ['#156781', 'M11 16l13-6 13 6v16l-13 6-13-6ZM11 16l13 6 13-6M24 22v16M17 13l13 6v6'],
  stripe: ['#5b449e', 'M13 15h22a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V18a3 3 0 0 1 3-3ZM10 21h27M16 28h6'],
  quickbooks: ['#076559', 'M13 11h22v26H13zm6 0v26m5-19h6m-6 6h6m-6 6h4'],
  xero: ['#194e93', 'M10 13q7-3 14 2 7-5 14-2v22q-7-3-14 2-7-5-14-2Zm14 2v22'],
  bank: ['#27496d', 'M10 19l14-9 14 9ZM11 36h26m-22-12v7m9-7v7m9-7v7'],
  gmail: ['#a64435', 'M10 14h28v20H10zm1 1 13 11 13-11M11 33l8-8m18 8-8-8'],
  sheets: ['#1d7051', 'M10 12h28v24H10zm0 8h28m-28 8h28m-19-8v16m10-16v16'],
  drive: ['#88521f', 'M10 14h11l4 4h13v17H10zm0 9h28m-17 6h6'],
}

export function SiteIcon({ id, size = 43 }: { id: SiteId; size?: number }) {
  const [color, path] = marks[id]
  return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 48 48">
    <rect x="1" y="1" width="46" height="46" rx="11" fill={color}/>
    <path d={path} fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
