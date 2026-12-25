import { Icon } from '../../office/Icons'
import { downloadCsv } from '../../desktopTransfer'

const dates = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'})
export const day = (iso:string) => dates.format(new Date(iso.slice(0,10)+'T00:00:00Z'))
export const months = ['2026-12','2026-11','2026-10','2026-09']
export const monthName = (period:string) => new Date(period + '-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})

type Field = string | number
function quote(value:Field) {
  if (typeof value === 'number') return (value / 100).toFixed(2)
  const text = /^\s*[=+@-]|^[\r\n\t]/.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"','""') + '"'
}

export function CSV({name,headers,rows}:{name:string; headers:string[]; rows:Field[][]}) {
  function download() {
    const data = [headers,...rows].map(row => row.map(quote).join(',')).join('\r\n')
    downloadCsv(name,data)
  }
  return <button type="button" disabled={!rows.length} className="oak-export" onClick={download}>
    <Icon name="download" size={16}/> Export CSV
  </button>
}

export function PdfIcon() {
  return <svg width="23" height="26" viewBox="0 0 24 27" aria-hidden="true">
    <path d="M4 1h11l6 6v17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z" fill="#de3e37"/>
    <path d="M15 1v6h6Z" fill="#ffb0a5"/>
    <text x="4" y="19" fill="white" fontSize="7" fontFamily="Arial" fontWeight="bold">PDF</text>
  </svg>
}
