import { AccountLink, Register } from '../stripe/Ledger'
import { useState } from 'react'
import type { StatementBatch, StatementLine } from '../../contract'
import { statementAccounts, type StatementAccount } from '../../business/statementAccounts.mjs'
import { categories } from '../../business/statementImport.mjs'
import { Menu, type Page } from './controls'
import { day, money } from './shared'
import { bookBalance, posted, remaining, statementReadOnly, suggest } from './statement'
import { Mapping, StatementFile, type Preview } from './StatementFile'
import './banking.css'

const paused = statementAccounts.filter(account=>account.disconnected)
const categoryName = (value:string) => value.split(' — ')[1]
const path = (account:StatementAccount) => 'banking/'+account.id
type AccountPage = Page & { account:StatementAccount, batch?:StatementBatch }

function Tile({account,batch,go,selected}:Pick<AccountPage,'account'|'batch'|'go'> & {selected:boolean}) {
  const synced = account.disconnected ? 'Nov 27' : 'Nov 30'
  return <button className="qb-tile" aria-pressed={selected} onClick={()=>go(path(account))}>
    <span>{account.name.split(' — ')[0]} ••{account.last4}<b aria-label={remaining(batch)+' for review'}>{remaining(batch)}</b></span>
    <strong>{money(batch?.closing ?? account.syncedBalance)}</strong>
    <small>Bank balance ({batch ? 'uploaded Nov 30' : 'synced '+synced})</small>
    <span className="qb-books"><small>In Cloud Ledger</small>{money(bookBalance(account,batch))}</span>
    {account.disconnected ? <em>! Feed paused Nov 27, 2026 (Error 102) · Missing Nov 28–30</em> : <em className="qb-active">{account.status}</em>}
  </button>
}

function Upload({account,go,save}:AccountPage) {
  const [preview,setPreview] = useState<Preview>()
  const [busy,setBusy] = useState(false)
  async function complete() {
    if (!preview || busy) return
    setBusy(true)
    try {
      await save({type:'qboStatement.import',accountId:account.id,filename:preview.filename,csv:preview.csv})
      go(path(account))
    } catch { setBusy(false) }
  }
  return <div className="qb-upload">
    <div className="q-title"><h1>Upload from file</h1><button className="q-link" onClick={()=>go(path(account))}>Cancel</button></div>
    <section className="q-card">
      <h2>{account.name} ••{account.last4}</h2>
      <p>Choose a CSV for Nov 28 – Nov 30, 2026. Transactions through Nov 27 are already in Cloud Ledger.</p>
      <StatementFile account={account} disabled={busy} onChange={setPreview}/>
    </section>
    {preview && <section className="q-card">
      <h2>Check your column mapping</h2>
      <p>{preview.filename}</p>
      <div className="q-scroll"><Mapping preview={preview}/></div>
      <div role="status">Nov 27 In Cloud Ledger {money(account.syncedBalance)} + {preview.lines.length} uploaded rows {preview.net>=0 ? '+' : ''}{money(preview.net)} = <b>{money(account.syncedBalance+preview.net)} Ending Balance</b> · Matches Nov 30 statement</div>
      <button className="q-primary" disabled={statementReadOnly || busy} onClick={complete}>Complete upload</button>
    </section>}
  </div>
}

type RowProps = Pick<AccountPage,'batch'|'save'> & { line:StatementLine }
function Transaction({line,batch,save}:RowProps) {
  const rule = suggest(line.description)
  const [category,setCategory] = useState(rule?.what ?? '')
  const [busy,setBusy] = useState(false)
  const payee = line.coding?.who || line.payee || rule?.who
  async function add() {
    if (!batch || busy) return
    setBusy(true)
    try {
      await save({type:'qboStatement.add',id:batch.id,reference:line.reference,
        coding:{who:payee || line.description.slice(0,120),what:category,why:line.description}})
    } catch { setBusy(false) }
  }
  return <tr>
    <td>{day(line.date)}</td><td title={line.reference}>{line.description}</td><td>{payee || '—'}</td>
    <td>{line.coding ? categoryName(line.coding.what) :
      <div className="qb-match">{rule?.what===category && <b>RULE</b>}
        <select aria-label={'Category for '+line.reference} value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">Select category</option>{categories.map(c=><option key={c} value={c}>{categoryName(c)}</option>)}
        </select>
      </div>}
    </td>
    <td className="q-num">{line.amount<0 && money(-line.amount)}</td>
    <td className="q-num">{line.amount>0 && money(line.amount)}</td>
    <td>{line.coding ? 'Categorized' : <button className="q-link" disabled={!category || busy || statementReadOnly} onClick={add}>Add</button>}</td>
  </tr>
}

function Transactions({account,batch,save,go}:AccountPage) {
  const [tab,setTab] = useState('For review')
  const [busy,setBusy] = useState(false)
  const tabs:Record<string,StatementLine[]> = {
    'For review':batch?.lines.filter(line=>!line.coding) ?? [],
    Categorized:posted(account,batch), Excluded:[],
  }
  async function undo() {
    if (!batch || busy) return
    setBusy(true)
    try {
      await save({type:'qboStatement.delete',id:batch.id})
      setTab('For review')
    } catch { /* The shared save handler displays the error. */ }
    finally { setBusy(false) }
  }
  return <section className="q-card">
    <nav className="q-tabs">{Object.entries(tabs).map(([name,rows])=>
      <button key={name} aria-current={tab===name ? 'page' : undefined} onClick={()=>setTab(name)}>{name} ({rows.length})</button>)}
    </nav>
    <div className="q-tools"><b>{account.name}</b>
      {batch && <><span>{batch.filename}</span><button className="q-link" disabled={statementReadOnly || busy}
        onClick={undo}>Undo uploaded batch</button></>}
    </div>
    <div className="q-scroll"><table aria-label="Bank transactions">
      <thead><tr>{['Date','Description','Payee','Category or match','Spent','Received','Action'].map(name=>
        <th key={name} className={['Spent','Received'].includes(name)?'q-num':''}>{name}</th>)}</tr></thead>
      <tbody>{tabs[tab].map((line,i)=><Transaction key={(tab==='Categorized' && i<account.synced.length ? 'feed' : batch?.id)+line.reference}
        line={line} batch={batch} save={save}/>)}</tbody>
    </table></div>
    {!tabs[tab].length && <div className="qb-empty">
      {tab==='For review' && account.disconnected && !batch ? <>
        <h2>Transactions synced through Nov 27</h2>
        <p>Upload Nov 28–30 activity to review the remaining transactions.</p>
        <button className="q-link" onClick={()=>go(path(account)+'/upload')}>Upload from file</button>
      </> : 'No transactions in this view.'}
    </div>}
  </section>
}

export default function Banking({id,upload,...page}:Page & {id?:string,upload:boolean}) {
  const [status,setStatus] = useState('')
  const account = id && id!=='stripe' ? statementAccounts.find(a=>a.id===id) : paused[0]
  if (!account) return <p role="alert">Account not found.</p>
  const findBatch = (a:StatementAccount) => page.store.qboStatementImports.find(b=>b.accountId===a.id)
  const batch = findBatch(account)
  const canUpload = id !== 'stripe' && account.disconnected && !batch
  if (upload && canUpload) return <Upload {...page} account={account}/>
  return <div className="qb-banking">
    <div className="q-title">
      <h1>Bank transactions</h1>
      <button className="q-link" onClick={()=>page.go('card-3821')}>Business Card ••3821</button>
      <select aria-label={"All "+statementAccounts.length+" linked accounts"} value="" onChange={e=>page.go('banking/'+e.target.value)}>
        <option disabled value="">All {statementAccounts.length} linked accounts ▾ · {paused.length} feeds paused Nov 27</option>
        {statementAccounts.map(a=><option key={a.id} value={a.id}>{a.id} · {a.name} ••{a.last4}</option>)}
      </select>
      {id !== 'stripe' && <button className="q-outline" onClick={()=>setStatus(account.status)}>View feed status</button>}
      <Menu label="Link account ▾" style="q-primary">
        <button disabled={!canUpload} onClick={()=>page.go(path(account)+'/upload')}>Upload from file</button>
        {!canUpload && <p>{batch ? 'Undo the current batch before uploading again.' : 'No missing transactions.'}</p>}
      </Menu>
    </div>
    {status && <p role="status">{status}</p>}
    <div className="qb-tiles">{(account.disconnected ? paused : [...paused,account]).map(a=>
      <Tile key={a.id} account={a} selected={id!=='stripe' && a===account} batch={findBatch(a)} go={page.go}/>)}
      <AccountLink store={page.store} selected={id==='stripe'}/></div>
    {id==='stripe' ? <Register store={page.store} banking/> : <Transactions {...page} account={account} batch={batch}/>}
  </div>
}
