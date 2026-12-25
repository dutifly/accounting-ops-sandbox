import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppProps, StatementBatch } from '../../contract'
import type { StatementAccount } from '../../business/statementAccounts.mjs'
import { accountPath, path, readOnly, xeroQuery } from './common'
import { bookBalance } from '../finance/statement'
import { money } from '../finance/shared'

export type Bank = {account:StatementAccount, batch?:StatementBatch}
export type Books = {banks:Bank[], save:AppProps['save']}
export function ledgerBalance({account,batch}:Bank) {
  return bookBalance(account,batch)
}

export function Balances({account,batch}:Bank) {
  return <div className="xr-balances">
    <div>Statement balance<strong>{money(batch?.closing ?? account.closing)}</strong></div>
    <div>Balance in Business Books<strong>{money(ledgerBalance({account,batch}))}</strong></div>
  </div>
}

const shapes = {
  dots:<><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></>,
  menu:<path d="M3 5h18M3 12h18M3 19h18"/>,
  plus:<path d="M4 12h16M12 4v16"/>,
  search:<><circle cx="10" cy="10" r="7.4"/><path d="m15.5 15.5 6 6"/></>,
  help:<path d="M7 7a5 5 0 1 1 7 4.6q-2 1-2 4M12 20v.5"/>,
  bell:<path d="M3 16c0-2 2-2 2-7a7 7 0 0 1 14 0c0 5 2 5 2 7v1H3Zm6 3a3.2 3.2 0 0 0 6 0"/>,
  check:<path d="m4 12 5 5L20 6"/>,
  apps:<>{[4,12,20].flatMap(x=>[4,12,20].map(y=><circle key={x+'-'+y} cx={x} cy={y} r="1.65"/>))}</>,
  sparkle:<path d="M14 2Q15 12 24 13Q15 14 14 24Q13 14 4 13Q13 12 14 2M4 0Q5 4 9 5Q5 6 4 10Q4 6 0 5Q4 4 4 0"/>,
}
export function Glyph({icon}:{icon:keyof typeof shapes}) {
  const solid = ['dots','apps','sparkle'].includes(icon)
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={solid?'currentColor':'none'} stroke={solid?'none':'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[icon]}</svg>
}

export function Menu({label,title,children,align='right',className=''}:{
  label:ReactNode,title?:string,children:ReactNode,align?:'left'|'right',className?:string
}) {
  return <details className={'xr-dropdown '+className} name="xero-menu">
    <summary aria-label={title} title={title}>{label}</summary>
    <div className={'xr-menu xr-'+align}>{children}</div>
  </details>
}

export function Manage({account:a,batch,compact=false}:Bank & {compact?:boolean}) {
  return <Menu label={compact?<Glyph icon="dots"/>:'Manage Account ▾'} title="Manage Account ▾" className={compact?'xr-kebab':'xr-manage'}>
    <small>View</small>
    <a href={accountPath(a.id,'transactions')}>Account transactions</a>
    <a href={accountPath(a.id,'statements')}>Bank statements</a>
    <a href={path('reports')+xeroQuery(a.id)}>Reconciliation report</a>
    <small>Reconcile</small>
    <a href={accountPath(a.id,'reconcile')}>Reconcile account</a>
    {a.disconnected && (!batch || a.bank) && <a href={accountPath(a.id,'import')}>Import a Statement</a>}
    <a href={path('bank-rules')}>Bank rules</a>
  </Menu>
}

export function Modal({title,close,children}:{title:string,close:()=>void,children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog className="xr-modal" ref={ref} onCancel={close} aria-label={title}>
    <header className="xr-row"><h2>{title}</h2><button type="button" aria-label="Close" onClick={close}>×</button></header>
    {children}
  </dialog>
}

export function Editor({title,children,close,submit,action='Save'}:{
  title:string,children:ReactNode,close:()=>void,submit:(data:FormData)=>Promise<void>,action?:string
}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  return <Modal title={title} close={()=>{if(!busy)close()}}>
    <form onSubmit={async event=>{
      event.preventDefault()
      if (busy || readOnly) return
      setBusy(true)
      try {await submit(new FormData(event.currentTarget)); close()}
      catch(cause) {setBusy(false);setError(cause instanceof Error ? cause.message : 'Unable to save your changes.')}
    }}>
      <section>{children}{error && <p role="alert" className="xr-warning">{error}</p>}</section>
      <footer><button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="xr-primary" disabled={busy || readOnly}>{busy?'Saving…':action}</button>
      </footer>
    </form>
  </Modal>
}
