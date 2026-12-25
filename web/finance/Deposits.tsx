import { useState, type FormEvent } from 'react'
import type { AppProps, Entry } from '../../contract'
import { asOf, ExportCsv, Icon, Sheet, Empty, useLedger, day, money, account } from './shared'

const blank:Entry = {id:'', date:asOf, reference:'', amount:0, account, memo:''}

const readOnly = document.documentElement.dataset.readOnly === 'true'

function EntryDialog({entry,accounts,save,close,copy,done}: {
  entry:Entry, accounts:string[], save:AppProps['save'], close:()=>void, copy:()=>void, done:(message:string)=>void
}) {
  const [editing,setEditing] = useState(!entry.id)
  const [confirm,setConfirm] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (field:string) => String(fields.get(field) ?? '').trim()
    const parts = /^\$?\s*(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(value('amount'))
    const amount = parts ? Number(parts[1].replaceAll(',','')) * 100 + Number((parts[2] || '').padEnd(2,'0')) : 0
    if (!confirm && (!value('reference') || !value('account'))) {
      setError('Enter a reference and an account.')
      return
    }
    if (!confirm && (amount <= 0 || amount >= 1e9)) {
      setError('Enter a positive amount below $10 million with up to two decimal places.')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (confirm) {
        await save({type:'entry.delete', id:entry.id})
        done('Deposit ' + entry.id + ' deleted.')
      } else {
        await save({type:'entry.save', entry:{
          id:entry.id, amount, date:value('date'), reference:value('reference'),
          account:value('account'), memo:value('memo')
        }})
        done('Deposit ' + value('reference') + ' saved.')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this change.')
      setBusy(false)
    }
  }
  return <Sheet title={confirm ? 'Delete deposit?' : !entry.id ? 'New bank deposit' : editing ? 'Edit deposit' : 'Bank deposit'} close={close} busy={busy}>
    {confirm ? <form onSubmit={submit}>
      <p>Remove deposit <b>{entry.id}</b> for <b>{money(entry.amount)}</b> from {entry.account}? This cannot be undone.</p>
      {error && <p className="fin-error" role="alert">{error}</p>}
      <footer>
        <button className="fin-btn" type="button" disabled={busy} onClick={()=>{setConfirm(false);setError('')}}>Cancel</button>
        <button className="fin-btn danger" disabled={busy}>Delete deposit</button>
      </footer>
    </form> : editing ? <form onSubmit={submit}>
      {entry.id && <div className="fin-overline">{entry.id}</div>}
      <div className="fin-fieldset">
        <label>Deposit to<input name="account" required list="qb-accounts" maxLength={160} defaultValue={entry.account}/></label>
        <datalist id="qb-accounts">{accounts.map(a=><option key={a} value={a}/>)}</datalist>
        <label>Date<input name="date" type="date" required defaultValue={entry.date}/></label>
        <label>Reference<input name="reference" required maxLength={100} defaultValue={entry.reference}/></label>
        <label>Amount (USD)<input name="amount" required inputMode="decimal" placeholder="0.00"
          defaultValue={entry.amount ? (entry.amount/100).toFixed(2) : ''}/></label>
        <label>Memo<textarea name="memo" rows={3} maxLength={2000} defaultValue={entry.memo}/></label>
      </div>
      {error && <p className="fin-error" role="alert">{error}</p>}
      <footer>
        <button className="fin-btn" type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="fin-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save deposit'}</button>
      </footer>
    </form> : <>
      <div className="fin-overline">{entry.id}</div>
      <div className="fin-sum">{money(entry.amount)}</div>
      <dl>
        <dt>Deposit date</dt><dd>{day(entry.date)}</dd>
        <dt>Reference</dt><dd>{entry.reference}</dd>
        <dt>Deposit to</dt><dd>{entry.account}</dd>
        <dt>Memo</dt><dd>{entry.memo || '—'}</dd>
      </dl>
      {!readOnly && <footer>
        <button className="fin-btn destructive" onClick={()=>setConfirm(true)}>Delete</button>
        <button className="fin-btn" onClick={copy}>Copy to new</button>
        <button className="fin-btn primary" onClick={()=>setEditing(true)}>Edit deposit</button>
      </footer>}
    </>}
  </Sheet>
}

export default function Deposits({store,save,selectedId}:AppProps & {selectedId?:string}) {
  const ledger = useLedger(store.entries, {})
  const accounts = Array.from(new Set([account,...store.entries.map(e=>e.account)]))
  const [initial,setInitial] = useState(blank)
  const [selected,setSelected] = useState<string|null>(selectedId==='new' && !readOnly ? '' : selectedId || null)
  const [notice,setNotice] = useState('')
  const current = selected === '' ? initial : store.entries.find(e => e.id === selected)
  function open(id:string,template=blank) {setSelected(id);setInitial(template);setNotice('')}
  return <div className="fin-site fin-qb">
    <section className="qb-page" aria-label="Bank deposits">
      <h1>Bank deposits</h1>
      {!readOnly && <button className="fin-btn" onClick={()=>open('')}><Icon name="add"/>New deposit</button>}
      {selected && !current && <p role="alert">Deposit not found.</p>}
      {notice && <div role="status" className="qb-toast"><Icon name="check"/>{notice}
        <button className="fin-link" aria-label="Dismiss" onClick={()=>setNotice('')}><Icon name="close"/></button></div>}
      <div className="qb-card">
        {ledger.controls}
        <div className="fin-caption">
          <span aria-live="polite">{ledger.rows.length} {ledger.rows.length === 1 ? 'deposit' : 'deposits'} · <strong>{money(ledger.rows.reduce((total,e)=>total + e.amount,0))}</strong></span>
          <ExportCsv name="quickbooks-bank-deposits" columns={['Date','Deposit ID','Reference','Account','Memo','Amount (USD)']}
            rows={ledger.rows.map(e=>[e.date,e.id,e.reference,e.account,e.memo,e.amount])}/>
        </div>
        <div className="fin-scroll">
          <table aria-label="Bank deposits"><thead><tr>
            {ledger.dateHeader}<th>Deposit ID</th><th>Reference</th><th>Account</th><th>Memo</th><th className="fin-number">Amount</th>
          </tr></thead><tbody>
            {ledger.rows.map(e => <tr key={e.id} onClick={()=>open(e.id)}>
              <td>{day(e.date)}</td>
              <td><button className="fin-link" aria-label={'Open deposit ' + e.id}>{e.id}</button></td>
              <td>{e.reference}</td><td>{e.account}</td><td className="qb-memo">{e.memo || '—'}</td>
              <td className="fin-number">{money(e.amount)}</td>
            </tr>)}
          </tbody></table>
        </div>
        {!ledger.rows.length && <Empty noun="deposits" clear={ledger.clear}/>}
      </div>
    </section>

    {current && <EntryDialog key={current.id} entry={current} accounts={accounts} save={save} close={()=>setSelected(null)}
      copy={()=>open('',{...current,id:'',reference:'',date:asOf})}
      done={message=>{setSelected(null);setNotice(message)}}/>}
  </div>
}
