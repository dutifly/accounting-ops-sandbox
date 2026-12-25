import { useId, useState } from 'react'
import { asOf } from '../../business/xeroDocuments.mjs'
import type { StatementLine } from '../../contract'
import { money } from '../finance/shared'
import { path, accountPath, readOnly, remaining } from './common'
import { Balances, Editor, Glyph, Manage, Menu, type Bank, type Books } from './Controls'

export function BalanceChart({opening,lines}:{opening:number,lines:StatementLine[]}) {
  const id = useId()
  const [day,setDay] = useState<number>()
  const end = lines.reduce((last,line)=>line.date>last?line.date:last,asOf)
  const start = Date.parse(end)-30*86400000
  const label = (i:number)=>new Date(start+i*86400000).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  const values:number[] = Array(31).fill(0)
  values[0] = opening
  for (const line of lines) {
    const index=Math.max(0,(Date.parse(line.date)-start)/86400000)
    values[index]+=line.amount
  }
  for (let i=1;i<values.length;i++) values[i] += values[i-1]
  const bottom = Math.min(0,...values)
  const span = Math.max(...values,0) - bottom || 1
  const y = (v:number)=>68-(v-bottom)*63/span
  const x = (i:number)=>4+i*33
  const points = values.map((v,i)=>x(i)+','+y(v)).join(' ')
  const zero = y(0)
  return <div className="xr-plot" onMouseLeave={()=>setDay(undefined)}>
    <svg viewBox="0 0 998 75" preserveAspectRatio="none" role="img" aria-label={'Daily statement balance, '+label(0)+' – '+label(30)}
      onMouseMove={e=>{
        const r=e.currentTarget.getBoundingClientRect()
        setDay(Math.round((e.clientX-r.left)*30/r.width))
      }}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="75" gradientUnits="userSpaceOnUse">
        <stop offset={zero/75} stopColor="#0078c8"/><stop offset={zero/75} stopColor="#d53248"/>
      </linearGradient></defs>
      <line x1="0" y1={zero} x2="998" y2={zero} stroke="#abb4bd"/>
      <polygon points={'4,'+zero+' '+points+' 994,'+zero} fill={'url(#'+id+')'} opacity=".35"/>
      <polyline points={points} fill="none" stroke={'url(#'+id+')'}/>
      {values.map((v,i)=><circle key={i} cx={x(i)} cy={y(v)} r={day===i?4:2.6} fill="#fff" stroke={v<0?'#d53248':'#247bb5'}/>)}
    </svg>
    {[1,8,15,22,29].map(d=><span key={d} style={{left:x(d)/9.98+'%'}}>{label(d)}</span>)}
    {day!==undefined && <output style={{left:Math.min(88,Math.max(12,day/0.3))+'%'}}>{label(day)} · {money(values[day])}</output>}
  </div>
}

function AccountCard({account:a,batch}:Bank) {
  const count=remaining(batch)
  const lines=[...a.synced.filter(line=>line.source!=='Payment'),...(batch?.lines ?? [])]
  return <article className="xr-bank" id={a.id}>
    <header className="xr-row">
      <div>
        <h2><a href={accountPath(a.id,'reconcile')}>{a.name}</a></h2>
        <div>{a.bank ?? 'Clearbend Commercial'} ••{a.last4} · {a.id} · USD</div>
      </div>
      <Manage account={a} batch={batch} compact/>
    </header>
    <section>
      <div className="xr-row">
        <div className="xr-feed">
          {a.disconnected && !batch ? <><strong>Statement required</strong>
            <a href={accountPath(a.id,'import')} className="xr-primary">Import a bank statement</a></> :
            count ? <button className="xr-primary" onClick={()=>location.assign(accountPath(a.id,'reconcile'))}>Reconcile {count} {count===1?'item':'items'}</button> :
            <a className="xr-done" href={accountPath(a.id,'transactions')}><Glyph icon="check"/>Reconciled</a>}
        </div>
        <div className="xr-bank-values">
          <Balances account={a} batch={batch}/>
          <small title={a.status} className={a.disconnected?'xr-offline':''}>
            {a.status}
          </small>
        </div>
      </div>
      {!!lines.length && <BalanceChart opening={a.opening} lines={lines}/>}
    </section>
  </article>
}

function Order({banks,save,close}:Books & {close:()=>void}) {
  const [list,setList]=useState(banks.map(b=>b.account))
  function move(from:number,to:number) {
    if (from<0 || from>=list.length || to<0 || to>=list.length) return
    const next=list.slice()
    next.splice(to,0,...next.splice(from,1))
    setList(next)
  }
  return <Editor title="Edit account order" close={close} submit={()=>save({type:'bank.order',ids:list.map(a=>a.id)})}>
    {list.map((a,i)=><div className="xr-sort" key={a.id} draggable
      onDragStart={e=>e.dataTransfer.setData('application/x-xero-order',String(i))}
      onDragOver={e=>e.preventDefault()} onDrop={e=>{
        e.preventDefault()
        const source=e.dataTransfer.getData('application/x-xero-order')
        if (source) move(Number(source),i)
      }}>
      <span>⠿</span>{a.name}
      <button type="button" aria-label={'Move '+a.name+' up'} disabled={!i} onClick={()=>move(i,i-1)}>↑</button>
      <button type="button" aria-label={'Move '+a.name+' down'} disabled={i===list.length-1} onClick={()=>move(i,i+1)}>↓</button>
    </div>)}
  </Editor>
}

export default function BankAccounts({banks,save,stripe}:Books & {stripe:React.ReactNode}) {
  const [all,setAll]=useState(true)
  const [search,setSearch]=useState('')
  const [dialog,setDialog]=useState('')
  const disconnected=banks.filter(b=>b.account.disconnected)
  const accounts=(all?banks:disconnected).filter(({account:a})=>
    [a.name,a.bank,a.last4,a.id].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const close=()=>setDialog('')
  return <>
    <div className="xr-title"><h1>Bank accounts</h1>
      <div className="xr-actions">
        <a className="xr-secondary" href={path('bank-rules')}>Manage bank rules</a>
        <button className="xr-primary" disabled={readOnly} onClick={()=>setDialog('add')}>Add bank account</button>
        <Menu className="xr-kebab" label={<Glyph icon="dots"/>} title="Bank account options">
          <button disabled={readOnly} onClick={()=>setDialog('order')}>Edit account order</button>
          <a href={path('reports')}>Reconciliation report</a>
        </Menu>
      </div>
    </div>
    <main className="xr-wrap">
      {stripe}
      <div className="xr-row xr-filter">
        <div className="xr-tabs">
          <button aria-pressed={all} onClick={()=>setAll(true)}>All bank accounts ({banks.length})</button>
          <button aria-pressed={!all} onClick={()=>setAll(false)}>Disconnected feeds ({disconnected.length})</button>
        </div>
        <label><Glyph icon="search"/><input type="search" aria-label="Filter by account name or last 4 digits"
          placeholder="Search bank accounts" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      </div>
      {accounts.map(b=><AccountCard key={b.account.id} {...b}/>)}
      {!accounts.length && <p>No bank accounts match your search.</p>}
      <small>{banks.length} Bank Accounts · {disconnected.length} Feeds Disconnected · {banks.length-disconnected.length} Direct Feeds Active</small>
    </main>
    {dialog==='order' && <Order banks={banks} save={save} close={close}/>}
    {dialog==='add' && <Editor title="Add bank account" close={close} action="Add account" submit={async data=>{
      const name=String(data.get('name')).trim()
      await save({type:'bank.add',name,bank:String(data.get('bank')),last4:String(data.get('last4'))})
      setAll(true)
      setSearch(name)
    }}>
      <p>Manual USD accounts start with a balance of $0.00.</p>
      <label>Bank name<input name="bank" maxLength={80} required/></label>
      <label>Account name<input name="name" maxLength={80} required/></label>
      <label>Account number (last 4 digits)<input name="last4" pattern="[0-9]{4}" maxLength={4} inputMode="numeric" required/></label>
    </Editor>}
  </>
}
