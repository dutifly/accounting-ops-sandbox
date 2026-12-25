import { useState } from 'react'
import type { AppProps, XeroDemo } from '../../contract'
import { Glyph, Manage, Modal, ledgerBalance, type Bank } from './Controls'
import { accountPath, organizationInitials, organizationName, path, readOnly, remaining } from './common'
import { demoNumbers } from './demo'
import { Widget } from './Widgets'
import './homepage.css'

const widgetNames:Record<string,string>={
  invoices:'Invoices owed to you',bills:'Bills to pay',
  tasks:'Tasks',payments:'Recent invoice payments',cash:'Cash in and out',profit:'Net profit or loss',
  expenses:'Expense summary',watchlist:'Chart of accounts watchlist'
}
const decimal=(cents:number)=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})

function BankWidget({bank,editing}:{bank:Bank,editing:boolean}) {
  const {account,batch}=bank
  const {id,name}=account
  const due=remaining(batch)
  const balance=batch?.closing ?? account.closing
  const date=batch && new Date(batch.end+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})
  const transactions=accountPath(id,'transactions')
  return <div className="xw xh-bank">
    <header className="xw-heading">
      <h2><a href={transactions}>{name}</a></h2>
      <Manage {...bank} compact/>
    </header>
    <small>{demoNumbers[id] ?? '••'+account.last4}</small>
    <div className="xw-totals">
      <div><strong>{decimal(balance)}</strong><a href={accountPath(id,'statements')}>Statement balance{date && ' ('+date+')'}</a></div>
      <div><strong>{decimal(ledgerBalance(bank))}</strong><a href={transactions}>Balance in Business Books</a></div>
    </div>
    <div className="xw-status"><div>Balance difference<span>{decimal(balance-ledgerBalance(bank))}</span></div></div>
    {!editing && <footer className="xw-actions">
      {due ? <button className="xh-blue" onClick={()=>location.assign(accountPath(id,'reconcile'))}>Reconcile {due} {due===1?'item':'items'}</button> :
        <button onClick={()=>location.assign(transactions)}>Review transactions</button>}
      {account.disconnected && (!batch || account.bank) && <button onClick={()=>location.assign(accountPath(id,'import'))}>Import bank statement</button>}
    </footer>}
  </div>
}

type Layout=XeroDemo['layout']
type HomeProps={banks:Bank[],demo:XeroDemo,save:AppProps['save']}

function toggle(list:string[],id:string) {
  return list.includes(id)?list.filter(i=>i!==id):[...list,id]
}

export default function Homepage({banks,demo,save}:HomeProps) {
  const names:Record<string,string>={...widgetNames,...Object.fromEntries(banks.map(({account})=>[account.id,account.name]))}
  const [draft,setDraft]=useState<{previous:Layout,layout:Layout}>()
  const [busy,setBusy]=useState(false)
  const editing=!!draft
  const layout=draft?.layout ?? demo.layout
  function setLayout(layout:Layout) {
    if (draft && !busy) setDraft({...draft,layout})
  }
  const [tips,setTips]=useState(true)
  const [dialog,setDialog]=useState('')
  const [drag,setDrag]=useState('')
  const [error,setError]=useState('')
  const {hidden,compact}=layout
  const visible=layout.order.filter(id=>!hidden.includes(id))
  const hide=(id:string)=>setLayout({...layout,hidden:toggle(hidden,id)})
  function move(from:string,to:string) {
    const order=[...layout.order]
    const index=order.indexOf(to)
    if (index<0 || !order.includes(from)) return
    order.splice(order.indexOf(from),1)
    order.splice(index,0,from)
    setLayout({...layout,order})
  }
  async function done() {
    if (!draft || busy || readOnly) return
    setBusy(true)
    setError('')
    try {
      if (layout!==draft.previous) await save({type:'xero.demo',action:{type:'home.layout',layout,previous:draft.previous}})
      setDraft(undefined)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save homepage changes.')
    } finally {setBusy(false)}
  }
  const close=()=>setDialog('')
  return <div className="xh">
    <div className="xh-mast xr-row">
      <h1><span>{organizationInitials()}</span>{organizationName()}</h1>
    </div>
    <main className="xh-shell">
      <div className="xr-row xh-toolbar">
        <h2>Business Overview</h2>
        {editing ? <div className="xr-actions">
          <button aria-expanded={tips} onClick={()=>setTips(!tips)}>How it works</button>
          <button className="xh-button" disabled={busy} onClick={()=>setDialog('Show and hide widgets')}><Glyph icon="plus"/>Add widget</button>
          <button className="xh-button xh-blue" disabled={busy || readOnly} onClick={done}><Glyph icon="check"/>{busy?'Saving…':'Done'}</button>
        </div> : <button className="xh-button xh-blue" disabled={readOnly} onClick={()=>setDraft({previous:demo.layout,layout:demo.layout})}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            <path d="m2 14 3.3-.9 8.3-8.3q.7-.7 0-1.4l-1-1q-.7-.7-1.4 0l-8.3 8.3zM10 3.6 12.4 6"/>
          </svg>Edit homepage
        </button>}
      </div>
      {error && <p role="alert">{error} <button onClick={()=>{setDraft(undefined);setError('')}}>Discard changes</button></p>}
      {editing && tips && <aside className="xh-tips">
        <div className="xr-row"><h2>How it works</h2><button aria-label="Hide tips" onClick={()=>setTips(false)}>×</button></div>
        Drag widgets to rearrange your homepage. Use the controls below a widget to resize or remove it.
        You can bring it back at any time with Add widget.
      </aside>}
      <div role="region" aria-label={'Dashboard of '+visible.length+' widgets'} className={'xh-grid'+(editing?' xh-editing':'')}>
        {visible.map((id,index)=>{
          const bank=banks.find(b=>b.account.id===id)
          const small=!!bank || compact.includes(id)
          return <article className={'xhome-card'+(small?' xh-small':'')+(!bank && small?' xh-compact':'')}
            key={id} aria-label={names[id]} draggable={editing && !busy}
            onDragStart={e=>{e.dataTransfer.effectAllowed='move';setDrag(id)}} onDragEnd={()=>setDrag('')}
            onDragOver={e=>{if(drag) e.preventDefault()}} onDrop={e=>{if(drag){e.preventDefault();move(drag,id)}}}>
            {bank ? <BankWidget bank={bank} editing={editing}/> :
              <Widget id={id} demo={demo} save={save} editing={editing} bank={banks[0]}/>}
            {editing && <div className="xh-editbar">
              <button disabled={busy} aria-label={'Remove '+names[id]} onClick={()=>hide(id)}>−</button>
              <button disabled={busy || !index} aria-label={'Move '+names[id]+' earlier'} onClick={()=>move(id,visible[index-1])}>↑</button>
              <button disabled={busy || index===visible.length-1} aria-label={'Move '+names[id]+' later'} onClick={()=>move(id,visible[index+1])}>↓</button>
              {!bank && <button disabled={busy} onClick={()=>setLayout({...layout,compact:toggle(compact,id)})}>{small?'Expand':'Shrink'} ↕</button>}
            </div>}
          </article>
        })}
      </div>
      {!visible.length && <p>Add widgets to your homepage using Edit homepage.</p>}
    </main>
    {dialog && <Modal title={dialog} close={close}>
        <section>{['Bank accounts','Widgets'].map((group,index)=><div key={group}>
          <h3>{group}</h3>
          {layout.order.filter(id=>index?widgetNames[id]:!widgetNames[id]).map(id=>
            <label key={id}><span>{names[id]}{demoNumbers[id] && <small>{demoNumbers[id]}</small>}</span>
              <input type="checkbox" role="switch" checked={!hidden.includes(id)} onChange={()=>hide(id)}/>
            </label>)}
        </div>)}
        <a href={path()}>Manage bank accounts</a></section>
      <footer><button className="xh-button xh-blue" onClick={close}>Done</button></footer>
    </Modal>}
  </div>
}
