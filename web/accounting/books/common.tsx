import { useEffect, useRef, type ReactNode } from 'react'
import {link} from '../common'
import {openDocument} from '../pdf'
import {AS_OF,START, type AppProps} from '../types'

export const asOf = AS_OF
export const start = START
export const months = ['2026-09', '2026-10', '2026-11']
const usd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',currencySign:'accounting'})
const calendar = new Intl.DateTimeFormat('en-US', {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const monthYear = new Intl.DateTimeFormat('en-US', {month:'long',year:'numeric',timeZone:'UTC'})
export const money = (amount:number) => usd.format(amount / 100)
export const dateText = (date:string) => calendar.format(new Date(date + 'T00:00:00Z'))
export const periodName = (month:string) => month ? monthYear.format(new Date(month + '-01T00:00:00Z')) : 'Sep – Nov 2026'
export const monthEnd = (month:string) => month ? month + (month.endsWith('10') ? '-31' : '-30') : asOf

export function cents(value:string) {
  const parts = /^\$?\s*(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(value.trim())
  if (!parts) return 0
  const amount = Number(parts[1].replaceAll(',', '')) * 100 + Number((parts[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(amount) ? amount : 0
}

export function Period({month,setMonth,required=false}:{
  month:string, setMonth:(month:string)=>void, required?:boolean
}) {
  return <label>Period<select value={month} onChange={event=>setMonth(event.target.value)}>
    {!required && <option value="">{periodName('')}</option>}
    {months.map(m=><option key={m} value={m}>{periodName(m)}</option>)}
  </select></label>
}

export function Panel({title,close,busy,children}:{
  title:string,close:()=>void,busy?:boolean,children:ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog = ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-label={title} onCancel={event=>{event.preventDefault();if (!busy) close()}}>
    <header><h2>{title}</h2>
      <button type="button" className="qba-close" aria-label="Close" disabled={busy} onClick={close}>×</button>
    </header>
    {children}
  </dialog>
}

export function NoResults({text='No transactions match your filters.'}:{text?:string}) {
  return <div role="status" className="qba-empty">{text}</div>
}

export function Source({ctx, id}:{ctx:AppProps, id?:string}) {
  const {client,books}=ctx
  const source=books.files.find(f=>f.id===id)
  return source ? <div className="qba-source">
    <a href={link(client.id,'drive','file',source.id)}>{source.name}</a>
    <button type="button" className="qba-link" onClick={()=>void openDocument(client,books,source.id)}>View PDF</button>
    <button type="button" className="qba-link" onClick={()=>void openDocument(client,books,source.id,true)}>Download PDF</button>
  </div> : <span className="qba-muted">No attachment</span>
}
