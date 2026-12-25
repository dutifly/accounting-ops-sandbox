import { asOf, isPayroll, type XeroDocument } from '../../business/xeroDocuments.mjs'

// Keep the five visible chart buckets and the drill-down filters in sync.
export const periods=[
  {key:'older',label:'Older',from:'',to:'2026-12-12'},
  {key:'current',label:'This week',from:'2026-12-13',to:'2026-12-18'},
  {key:'following',label:'Dec 19 – 25',from:'2026-12-19',to:'2026-12-25'},
  {key:'year-end',label:'Dec 26, 2026 – Jan 1, 2027',from:'2026-12-26',to:'2027-01-01'},
  {key:'future',label:'From Jan 2',from:'2027-01-02',to:''},
]
export function matchesPeriod(row:XeroDocument,period:typeof periods[number]) {
  return row.status==='awaiting' && !isPayroll(row) && row.deadline>=period.from && (!period.to || row.deadline<=period.to)
}

export function overviewFilter(hash:string) {
  const period=periods.find(p=>'period-'+p.key===hash)
  if (period) return {label:period.label,matches:(row:XeroDocument)=>matchesPeriod(row,period)}
  if (hash==='non-payroll') return {label:'Excluding payroll',matches:(row:XeroDocument)=>!isPayroll(row)}
  if (hash.startsWith('customer=')) {
    const name=new URLSearchParams(hash).get('customer')
    return {label:name,matches:(row:XeroDocument)=>row.contact===name}
  }
  if (hash==='this-week' || hash==='next-week') {
    const start=new Date(asOf)
    start.setUTCDate(start.getUTCDate()-start.getUTCDay()+(hash==='next-week'?7:0))
    const from=start.toISOString().slice(0,10)
    start.setUTCDate(start.getUTCDate()+6)
    const to=start.toISOString().slice(0,10)
    return {label:'Due '+from+' – '+to,matches:(row:XeroDocument)=>row.deadline>=from && row.deadline<=to}
  }
}
