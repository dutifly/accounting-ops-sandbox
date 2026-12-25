import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Deposit, Entry } from '../../contract'
import { downloadCsv } from '../desktopTransfer'
import './finance.css'

export { account } from '../../business/bank.mjs'
export const asOf = '2026-12-11'
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export const money = (cents: number) => dollars.format(cents / 100)
export const day = (date: string) => dates.format(new Date(date + 'T00:00:00Z'))

const icons = {
  search: <><circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/></>,
  arrow: <path d="m9 6 6 6-6 6"/>,
  close: <path d="m6 6 12 12m0-12L6 18"/>,
  add: <path d="M5 12h14M12 5v14"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  ledger: <path d="M5 19V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 3v14"/>,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>,
  bank: <path d="m2 8 10-5 10 5v1H2Zm3 4v5m5-5v5m4-5v5m5-5v5M2 20h20"/>,
}

// Monetary fields are integer cents. Treat free-text cells as data even when
// a memo or reference starts with a spreadsheet formula character.
type CsvValue = string | number | null
function csvField(value:CsvValue) {
  if (value === null) return ''
  if (typeof value === 'number') return (value / 100).toFixed(2)
  const text = /^\s*[=+@-]|^[\r\n\t]/.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"', '""') + '"'
}

export function ExportCsv({name,columns,rows}:{
  name:string, columns:string[], rows:CsvValue[][]
}) {
  function download() {
    const text = [columns,...rows].map(row=>row.map(csvField).join(',')).join('\r\n')
    downloadCsv(name, text)
  }
  return <button type="button" className="fin-btn fin-export" disabled={!rows.length}
    title="Download the current results" onClick={download}><Icon name="download"/>Export CSV</button>
}
export function Icon({ name }: {name: keyof typeof icons}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

export function Sheet({title, close, children, busy}: {
  title:string, close:()=>void, children:ReactNode, busy?:boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="fin-sheet" aria-label={title}
    onCancel={e => {e.preventDefault(); if (!busy) close()}}>
    <header>
      <h2>{title}</h2>
      <button type="button" aria-label="Close" className="fin-btn icon" disabled={busy} onClick={close}><Icon name="close"/></button>
    </header>
    {children}
  </dialog>
}

export function useLedger<T extends Deposit | Entry>(
  records:T[], categories:Record<string,(row:T)=>boolean>, compareSameDay?:(a:T,b:T)=>number
) {
  const [search, setSearch] = useState('')
  const [exact, setExact] = useState(false)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [category, setCategory] = useState('')
  const [oldest, setOldest] = useState(false)
  function clear() {
    setSearch('')
    setExact(false)
    setStart('')
    setEnd('')
    setCategory('')
  }
  const query = search.trim().toLowerCase()
  const invalid = Boolean(start && end && end < start)
  const rows = records.filter(row => {
    if ((start && row.date < start) || (end && row.date > end)) return false
    if (category && !categories[category](row)) return false
    if (!query) return true
    if (exact) return row.reference.toLowerCase() === query
    const values = [...Object.values(row), money(row.amount), (row.amount / 100).toFixed(2)]
    return values.some(value => typeof value === 'string' && value.toLowerCase().includes(query))
  }).sort((a,b) => (oldest ? 1 : -1) * (a.date.localeCompare(b.date) || (compareSameDay?.(a,b) ?? 0)))
  const controls = <div className="fin-filters">
    <div className="fin-query">
      <label className="fin-search">
        <Icon name="search"/>
        <input aria-label="Search records" value={search} type="search" autoComplete="off" placeholder={exact ? 'Reference number' : 'Search by reference, amount or text'} onChange={e=>setSearch(e.target.value)}/>
      </label>
      <label className="fin-exact"><input type="checkbox" checked={exact} onChange={e=>setExact(e.target.checked)}/>Exact reference</label>
    </div>
    <div className="fin-period">
      <label>From<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>To<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
    </div>
    {Object.keys(categories).length > 0 &&
      <label>Filter<select value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All transactions</option>
        {Object.keys(categories).map(key => <option key={key}>{key}</option>)}
      </select></label>}
    <button type="button" className="fin-link" onClick={clear}>Clear filters</button>
    {invalid && <span role="alert" className="fin-error">Choose an end date on or after the start date.</span>}
  </div>
  const dateHeader = <th aria-sort={oldest ? 'ascending' : 'descending'}>
    <button className="fin-sort" type="button" onClick={()=>setOldest(!oldest)}>Date {oldest ? '↑' : '↓'}</button>
  </th>
  return {controls, rows, dateHeader, clear}
}

export function Empty({noun,clear}: {noun:string,clear:()=>void}) {
  return <div className="fin-empty" role="status">
    <Icon name="search"/>
    <strong>No {noun} found</strong>
    <span>Try a different search or date range.</span>
    <button className="fin-link" onClick={clear}>Clear filters</button>
  </div>
}
