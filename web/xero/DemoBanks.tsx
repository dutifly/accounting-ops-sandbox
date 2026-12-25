import { useState } from 'react'
import type { BankRule } from '../../contract'
import { Glyph, Manage, Menu, Modal, Editor, ledgerBalance, type Bank, type Books } from './Controls'
import { accountPath, path, remaining, xeroQuery } from './common'
import { BalanceChart } from './BankAccounts'
import { demoNumbers } from './demo'
import ImportStatement from './ImportStatement'
import { Statements, Transactions } from './Ledger'
import Reconcile from './Reconcile'
import './demo-banks.css'

type Props = Books & {id?:string,tab?:string,bankRules:BankRule[]}
const decimal=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
function amount(cents:number) {
  const value=decimal.format(Math.abs(cents)/100)
  return cents<0?'('+value+')':value
}

function BankCard({account,batch}:Bank) {
  const count=remaining(batch)
  const endDate=batch && new Date(batch.end+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  return <section className="xdb-card">
    <header className="xr-row">
      <div>
        <h2><a href={accountPath(account.id,'transactions')}>{account.name}</a></h2>
        {demoNumbers[account.id] ?? '••'+account.last4}
      </div>
      <Manage account={account} batch={batch} compact/>
    </header>
    <div className="xdb-body">
      {batch ? <>
        <div className="xr-row">
          {count ? <a className="xdb-action xdb-blue" href={accountPath(account.id,'reconcile')}>
            Reconcile {count} {count===1?'item':'items'}
          </a> : <a href={accountPath(account.id,'transactions')}>View transactions</a>}
          <dl>
            <dt>Balance in Business Books</dt><dd>{amount(ledgerBalance({account,batch}))}</dd>
            <dt>Statement balance ({endDate})</dt><dd>{amount(batch.closing)}</dd>
          </dl>
        </div>
        <BalanceChart opening={account.opening} lines={batch.lines}/>
      </> : <div className="xdb-empty">
        <span>No statements imported</span>
        <span>Balance in Business Books {amount(ledgerBalance({account,batch}))}</span>
        <a href={accountPath(account.id,'import')}>Import a bank statement</a>
      </div>}
    </div>
  </section>
}

function Overview({banks,save}:Books) {
  const [adding,setAdding]=useState(false)
  return <div className="xdb-overview">
    <div className="xdb-head xr-row">
      <h1>Bank accounts</h1>
      <div className="xr-actions">
        <a className="xdb-action" href={path('bank-rules')}>Manage bank rules</a>
        <button className="xdb-action xdb-blue" onClick={()=>setAdding(true)}>Add bank account</button>
        <Menu label={<Glyph icon="dots"/>} title="More options" className="xr-kebab">
          <a href={path('reports')}>Bank reconciliation summary</a>
          <a href={path('chart-of-accounts')}>Chart of accounts</a>
        </Menu>
      </div>
    </div>
    <main className="xdb-list">
      {banks.map(bank=><BankCard key={bank.account.id} {...bank}/>)}
    </main>
    {adding && <Editor title="Add bank account" close={()=>setAdding(false)} action="Add account" submit={async data=>{
      await save({type:'bank.add',bank:String(data.get('bank')),name:String(data.get('name')),last4:String(data.get('last4'))})
    }}>
      <label>Bank name<input name="bank" maxLength={80} required/></label>
      <label>Account name<input name="name" maxLength={80} required/></label>
      <label>Last four digits<input name="last4" maxLength={4} pattern="[0-9]{4}" required/></label>
    </Editor>}
  </div>
}

function Summary({account,batch}:Bank) {
  const [info,setInfo]=useState('')
  const balance=ledgerBalance({account,batch})
  const statement=batch?.closing ?? account.closing
  return <>
    <div className="xdb-balances">
      <strong>{account.bank}</strong>
      <div><strong>{amount(statement)}</strong>Statement Balance</div>
      <div><strong>{amount(balance)}</strong>Balance in Business Books</div>
      {statement!==balance && <button onClick={()=>setInfo('Different balances?')}>Different balances?</button>}
      <div className="xr-actions">
        <a href={path('reports')+xeroQuery(account.id)}>Reconciliation Report</a>
        <Manage account={account} batch={batch}/>
      </div>
    </div>
    {batch && <div className="xdb-auto">
      <div>{batch.lines.length-remaining(batch)} of {batch.lines.length} statement lines reconciled.{' '}
        <a href={accountPath(account.id,'statements')}>Review</a></div>
    </div>}
    {info && <Modal title={info} close={()=>setInfo('')}>
      <section>
        <p>The statement balance includes imported lines. The balance in Business Books includes recorded payments and reconciled transactions.</p>
        {remaining(batch) ? <a href={accountPath(account.id,'reconcile')}>Review unreconciled statement lines ({remaining(batch)})</a>
          : <a href={accountPath(account.id,'transactions')}>Review account transactions</a>}
      </section>
      <footer><button className="xr-primary" onClick={()=>setInfo('')}>Close</button></footer>
    </Modal>}
  </>
}

export default function DemoBanks({banks,id,tab='reconcile',save,bankRules}:Props) {
  if (!id) return <Overview banks={banks} save={save}/>
  const bank=banks.find(b=>b.account.id===id)
  if (!bank) return <main className="xdb-list">Bank account not found. <a href={path()}>Bank accounts</a></main>

  const names:Record<string,string>={
    reconcile:'Reconcile ('+remaining(bank.batch)+')',
    statements:'Bank statements',transactions:'Account transactions'
  }
  const active=tab==='import' || Object.hasOwn(names,tab) ? tab : 'reconcile'
  const content=active==='transactions' ? <Transactions {...bank} save={save}/> :
    active==='statements' ? <Statements {...bank} save={save}/> :
    active==='import' ? <ImportStatement {...bank} save={save}/> :
    <Reconcile {...bank} save={save} bankRules={bankRules}/>
  return <div className="xdb-detail">
    <div className="xdb-head">
      <a href={path()}>Bank Accounts</a>
      <Menu label={<>{bank.account.name} <span>{demoNumbers[id] ?? '••'+bank.account.last4}</span> ▾</>} align="left">
        {banks.map(({account:a})=><a key={a.id} href={accountPath(a.id,active)}>{a.name} {demoNumbers[a.id] ?? '••'+a.last4}</a>)}
      </Menu>
    </div>
    <main>
      {active==='import'?<h1>Import a bank statement</h1>:<>
        <Summary {...bank}/>
        <nav className="xdb-tabs" aria-label="Bank account">
          {Object.entries(names).map(([slug,name])=><a key={slug} href={accountPath(id,slug)}
            aria-current={active===slug?'page':undefined}>{name}</a>)}
        </nav>
      </>}
      {content}
    </main>
  </div>
}
