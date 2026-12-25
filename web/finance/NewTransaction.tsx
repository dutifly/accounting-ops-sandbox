import { useState } from 'react'
import type { QboRecord } from '../../business/financeActions.mjs'
import { categories } from './ledger'
import type { Page } from './controls'
import { asOf, Sheet } from './shared'

export const transactionKinds = new Map<string,QboRecord['kind']>([
  ['new-expense','Expense'],['new-check','Check'],['new-bill','Bill'],
  ['new-team','Team expense'],['new-journal','Journal entry'],['new-receipt','Sales receipt'],
])

export function NewTransaction({kind,store,save,go}:Page & {kind:QboRecord['kind']}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const bill = kind==='Bill'
  const journal = kind==='Journal entry'
  const receipt = kind==='Sales receipt'
  const close = ()=>go(journal||receipt?'audit#journal':bill?'bills':'expenses')
  return <div className="fin-site q-dialog"><Sheet title={'New '+kind.toLowerCase()} close={close} busy={busy}>
    <form onSubmit={async e=>{
      e.preventDefault()
      if (busy) return
      const data = new FormData(e.currentTarget)
      const get = (k:string)=>String(data.get(k)??'').trim()
      setBusy(true)
      try {
        await save({type:'qbo.create',kind,date:get('date'),due:get('due'),reference:get('reference'),
          amount:Math.round(Number(get('amount'))*100),category:get('category'),account:get('account'),
          memo:get('memo'),contact:get('contact')})
        close()
      } catch(cause) {
        setBusy(false)
        setError(cause instanceof Error ? cause.message : 'Could not save the transaction.')
      }
    }}>
      <div className="fin-fieldset">
        {!journal && <label>{receipt?'Customer':bill?'Vendor':'Payee'}
          <input name="contact" required list={receipt?undefined:'qb-vendors'} maxLength={160}/></label>}
        <datalist id="qb-vendors">{store.vendors.map(v=><option key={v.id} value={v.name}/>)}</datalist>
        <label>{bill?'Bill number':'Reference'}<input name="reference" required maxLength={100}/></label>
        <label>Date<input type="date" name="date" defaultValue={asOf} required/></label>
        {bill && <label>Due date<input type="date" name="due" required/></label>}
        {!bill && <label>{journal?'Debit account':receipt?'Deposit to':'Payment account'}
          <input name="account" required maxLength={160} list="qb-pay-accounts"/></label>}
        <datalist id="qb-pay-accounts">{Array.from(new Set(store.expenses.map(e=>e.account))).map(a=><option key={a}>{a}</option>)}</datalist>
        {journal || receipt ? <label>Credit account<input name="category" defaultValue={receipt?'Sales of Product Income':''} maxLength={160} required/></label> :
          <label>Category<select name="category" required defaultValue=""><option value="" disabled>Choose category</option>
            {categories.map(c=><option key={c}>{c}</option>)}</select></label>}
        <label>Amount (USD)<input type="number" min="0.01" step="0.01" name="amount" required/></label>
        <label>Memo<textarea name="memo" maxLength={2000}/></label>
      </div>
      {error && <p role="alert" className="fin-error">{error}</p>}
      <footer><button className="fin-btn" type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="fin-btn primary" disabled={busy}>Save {kind.toLowerCase()}</button></footer>
    </form>
  </Sheet></div>
}
