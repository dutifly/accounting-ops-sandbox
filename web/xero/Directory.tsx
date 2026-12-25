import { useEffect, useState } from 'react'
import { xeroRoute } from '../../server/pages.mjs'
import { categories } from '../../business/statementImport.mjs'
import { cashTotals } from '../../business/xeroOverview.mjs'
import type { BankRule, XeroDemo } from '../../contract'
import { day, money } from '../finance/shared'
import { accountPath, organizationName, path, readOnly, remaining, setXeroHash, xeroAnchor, xeroHash, xeroQuery } from './common'
import { Editor, ledgerBalance, type Books } from './Controls'

export const pages:Record<string,string>={
  'bank-rules':'Bank rules', 'chart-of-accounts':'Chart of accounts',
  reports:'Bank reconciliation summary', business:'Cash summary', contacts:'Contacts'
}
type DirectoryProps = Books & {bankRules:BankRule[],page:string,demo:XeroDemo}

function RuleList({bankRules,save}:Pick<DirectoryProps,'bankRules'|'save'>) {
  const [edit,setEdit]=useState<{index:number,previous:BankRule[],remove:boolean}>()
  const open=(index:number,remove=false)=>setEdit({index,previous:bankRules,remove})
  useEffect(()=>{
    function createFromLink() {
      // The previous page can still receive the popstate for another page's New action.
      if (readOnly || xeroHash()!=='new' || xeroRoute(location.pathname)?.page!=='bank-rules') return
      // Consume the action so the same shortcut can reopen the editor.
      setXeroHash('',true)
      setEdit({index:bankRules.length,previous:bankRules,remove:false})
    }
    createFromLink()
    window.addEventListener('popstate',createFromLink)
    return ()=>window.removeEventListener('popstate',createFromLink)
  },[bankRules])
  const current=edit?.previous[edit.index]
  return <>
    <div className="xr-row xr-subheading"><h2>Bank rules</h2>
      <button className="xr-primary" disabled={readOnly} onClick={()=>open(bankRules.length)}>Create rule</button>
    </div>
    <div className="xr-table"><table>
      <thead><tr><th>Order</th><th>Contact</th><th>Description contains</th><th>Account</th><th/></tr></thead>
      <tbody>{bankRules.map((r,i)=><tr key={i}>
        <td>{i+1}</td><td><button onClick={()=>open(i)}>{r.who}</button></td><td>{r.terms.join(' or ')}</td><td>{r.what}</td>
        <td><button disabled={readOnly} onClick={()=>open(i,true)}>Delete</button></td>
      </tr>)}</tbody>
    </table></div>
    {edit && <Editor title={edit.remove?'Delete rule':current?'Edit rule':'Create rule'} action={edit.remove?'Delete':'Save'}
      close={()=>setEdit(undefined)} submit={data=>{
        const rules=edit.previous.slice()
        if (edit.remove) rules.splice(edit.index,1)
        else rules[edit.index]={terms:String(data.get('terms')).split(','),who:String(data.get('who')),what:String(data.get('what'))}
        return save({type:'bank.rules',previous:edit.previous,rules})
      }}>
      {edit.remove ? <p>Delete the rule for {current?.who}? Previously reconciled transactions won’t change.</p> : <>
        <p>Suggest a contact and account when a statement description contains any of these terms.</p>
        <label>Description contains<input required name="terms" defaultValue={current?.terms.join(', ')} placeholder="Separate terms with commas"/></label>
        <label>Contact<input name="who" required maxLength={120} defaultValue={current?.who}/></label>
        <label>Allocate to<select name="what" defaultValue={current?.what ?? ''} required>
          <option value="">Choose an account</option>{categories.map(c=><option key={c}>{c}</option>)}
        </select></label>
      </>}
    </Editor>}
  </>
}

export default function Directory({page,banks,bankRules,save,demo}:DirectoryProps) {
  const [hash,setHash]=useState(xeroHash)
  useEffect(()=>{
    const update=()=>setHash(xeroHash())
    window.addEventListener('popstate',update)
    return ()=>window.removeEventListener('popstate',update)
  },[])
  const [search,setSearch]=useState('')
  const cash=banks.flatMap(({account,batch})=>[...account.synced,...(batch?.lines ?? [])].flatMap(l=>l.coding?[{...l,...l.coding,account,feed:account.synced.includes(l)}]:[]))
    .sort((a,b)=>b.date.localeCompare(a.date))
  const chart=[...new Set([...categories,...cash.map(row=>row.what)])].sort()
  const groups:Record<string,string[]>={
    ...demo.contactGroups,
    customers:[...demo.contactGroups.customers,...demo.invoices.map(row=>row.contact),...demo.quotes.map(row=>row.contact)],
    suppliers:[...demo.contactGroups.suppliers,...demo.bills.map(row=>row.contact),...demo.purchaseOrders.map(row=>row.contact)]
  }
  const contacts=[...new Set(Object.hasOwn(groups,hash) ? groups[hash] : [
    ...Object.values(groups).flat(),...bankRules.map(r=>r.who),...cash.map(l=>l.who)
  ])].filter(name=>name.toLowerCase().includes(search.toLowerCase()))
  const filtered=cash.filter(l=>(hash==='sales'?l.amount>0:hash==='purchases'?l.amount<0:true) &&
    [l.reference,l.who,l.what,l.why,l.account.name].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const report=page==='reports' && (hash==='income-statement' || hash==='bank-summary')
  const income=hash==='income-statement'
  const {inflow,outflow}=income ? {inflow:demo.overview.income,outflow:demo.overview.expenses} : cashTotals(demo.overview)
  const difference=inflow-outflow
  const reportRows=[
    [income?'Income':'Cash in',inflow],
    [income?'Expenses':'Cash out',income?outflow:-outflow],
    [income?(difference<0?'Net loss':'Net profit'):'Difference',difference]
  ] as const
  const title=report ? income?'Income Statement':'Bank Summary' : pages[page]
  return <>
    <div className="xr-title">
      <h1>{title}</h1>
      <small>As at Dec 14, 2026</small>
    </div>
    <main className="xr-wrap">
      {page==='contacts' && <div className="xr-card xr-contacts">
        {!readOnly && <a href={xeroAnchor('new')}>Add contact</a>}
        {hash==='new' && <Editor title="Add contact" close={()=>{setXeroHash('')}} submit={async data=>{
          await save({type:'xero.demo',action:{type:'contact.create',name:String(data.get('name')),group:String(data.get('group'))}})
          setSearch('')
        }}>
          <label>Name<input name="name" required maxLength={160}/></label>
          <label>Group<select name="group" required defaultValue=""><option value="" disabled>Choose a group</option>
            {Object.keys(demo.contactGroups).map(g=><option key={g}>{g}</option>)}</select></label>
        </Editor>}
        <div className="xr-row"><div className="xr-tabs">
          {['',...Object.keys(groups)].map(k=>
            <a key={k} href={xeroAnchor(k)} aria-current={hash===k}>{k?k[0].toUpperCase()+k.slice(1):'All contacts'}</a>)}
        </div><input type="search" aria-label="Search contacts" placeholder="Search contacts" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        {contacts.map(name=><p key={name}>{name}</p>)}
        {!contacts.length && <p>No contacts</p>}
        <a href={path()}>Bank accounts</a>
      </div>}
      {page==='bank-rules' && <RuleList bankRules={bankRules} save={save}/>}
      {page==='chart-of-accounts' && <>
        <input type="search" placeholder="Search accounts" aria-label="Search accounts" value={search} onChange={e=>setSearch(e.target.value)}/>
        <div className="xr-table"><table>
          <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Year-to-date activity</th></tr></thead>
          <tbody>{chart.filter(c=>c.toLowerCase().includes(search.toLowerCase())).map(c=>{
            const [code,name]=c.split(' — ')
            return <tr key={code}><td>{code}</td><td>{name}</td><td>{code.startsWith('4')?'Revenue':'Expense'}</td>
              <td>{money(cash.reduce((s,l)=>s+(l.what===c && l.date>='2026-01-01' && l.date<='2026-12-14'?l.amount:0),0))}</td></tr>
          })}</tbody>
        </table></div>
      </>}
      {report && <div className="xr-card">
        <a href={path('all-reports')}>All reports</a>
        <h2>{organizationName()}</h2>
        <p>{income?'Jan 1 – Dec 14, 2026':'Last 6 months'}</p>
        <div className="xr-table"><table><tbody>
          {reportRows.map(([label,value])=>
            <tr key={label}><th>{label}</th><td>{money(value)}</td></tr>)}
        </tbody></table></div>
      </div>}
      {page==='reports' && !report && <>
        <nav className="xr-tabs"><a href={path('all-reports')}>All reports</a><a href={xeroAnchor('bank-summary')}>Bank Summary</a><a href={xeroAnchor('income-statement')}>Income Statement</a></nav>
        <div className="xr-row xr-subheading"><h2>{organizationName()}</h2>
          <select aria-label="Bank account" value={hash} onChange={e=>{setXeroHash(e.target.value)}}>
            <option value="">All bank accounts</option>
            {banks.map(({account:a})=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="xr-table"><table>
          <thead><tr><th>Bank account</th><th>Balance in Business Books</th><th>Statement balance</th><th>Difference</th><th>Unreconciled</th></tr></thead>
          <tbody>{banks.filter(b=>!hash || b.account.id===hash).map(b=>{
            const {account:a,batch}=b
            const closing=batch?.closing ?? a.closing
            return <tr key={a.id}><td><a href={accountPath(a.id,'transactions')}>{a.name}</a></td>
              <td>{money(ledgerBalance(b))}</td><td>{money(closing)}</td><td>{money(closing-ledgerBalance(b))}</td>
              <td>{a.disconnected && !batch ? <a href={accountPath(a.id,'import')}>Import statement</a> :
                <a href={accountPath(a.id,'reconcile')}>{remaining(batch)} items</a>}</td></tr>
          })}</tbody>
        </table></div>
      </>}
      {page==='business' && <>
        <div className="xr-row">
          <div className="xr-tabs">{[['','All transactions'],['sales','Money received'],['purchases','Money spent']].map(([id,name])=>
            <a key={id} aria-current={id===hash} href={xeroAnchor(id)}>{name}</a>)}</div>
          <input type="search" placeholder="Search transactions" aria-label="Search transactions" value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <div className="xr-table"><table>
          <thead><tr><th>Date</th><th>Bank account</th><th>Contact</th><th>Reference</th><th>Account</th><th>Amount</th></tr></thead>
          <tbody>{filtered.map(l=><tr key={l.account.id+(l.feed?'feed':'import')+l.reference}>
            <td>{day(l.date)}</td><td>{l.account.name}</td><td>{l.who}</td>
            <td><a href={accountPath(l.account.id,'transactions')+xeroQuery((l.feed?'feed:':'')+encodeURIComponent(l.reference))}>{l.reference}</a></td>
            <td>{l.what}</td><td>{money(l.amount)}</td>
          </tr>)}</tbody>
          <tfoot><tr><th colSpan={5}>{filtered.length?'Total':'No matching reconciled transactions'}</th><th>{money(filtered.reduce((n,l)=>n+l.amount,0))}</th></tr></tfoot>
        </table></div>
      </>}
    </main>
  </>
}
