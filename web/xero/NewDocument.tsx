import type { AppProps, XeroDemo } from '../../contract'
import type { DocumentAction } from '../../business/financeActions.mjs'
import { asOf, type XeroDocument } from '../../business/xeroDocuments.mjs'
import { money } from '../finance/shared'
import { Editor } from './Controls'

type Props = Pick<AppProps,'save'> & {close:()=>void}
const titles = {invoices:'invoice',bills:'bill',quotes:'quote',purchaseOrders:'purchase order'}

export function NewDocument({collection,save,close,repeating=false}:Props & {
  collection:DocumentAction['collection'],repeating?:boolean
}) {
  const payable=collection==='invoices' || collection==='bills'
  const title='New '+(repeating?'repeating ':'')+titles[collection]
  return <Editor title={title} close={close} action={payable?'Save':'Save draft'} submit={async data=>{
    const field=(name:string)=>String(data.get(name) ?? '').trim()
    await save({type:'xero.demo',action:{type:'document.create',collection,contact:field('contact'),ref:field('ref'),
      date:field('date'),deadline:field('deadline'),amount:Math.round(Number(field('amount'))*100),
      status:repeating?'repeating':field('status')==='awaiting'?'awaiting':'draft',repeat:field('repeat')}})
  }}>
    <label>{collection==='invoices'||collection==='quotes'?'To':'Supplier'}<input required name="contact" maxLength={160}/></label>
    <label>Date<input required name="date" type="date" defaultValue={asOf}/></label>
    {payable && <label>Due date<input required name="deadline" type="date"/></label>}
    <label>Reference<input name="ref" maxLength={120}/></label>
    <label>Amount (USD)<input required name="amount" type="number" min="0.01" step="0.01"/></label>
    {repeating ? <label>Repeat every<select name="repeat"><option>Month</option><option>Week</option><option>Year</option></select></label> :
      payable && <label>Status<select name="status"><option value="draft">Draft</option><option value="awaiting">Awaiting payment</option></select></label>}
  </Editor>
}

export function Payment({save,close,collection,record,demo}:Props & {
  collection:'invoices'|'bills',record:XeroDocument,demo:XeroDemo
}) {
  return <Editor title="Record payment" close={close} action="Record payment" submit={async data=>{
    await save({type:'xero.demo',action:{type:'document.payment',collection,id:record.id,
      accountId:String(data.get('accountId')),previousDue:record.due,date:String(data.get('date')),
      amount:Math.round(Number(data.get('amount'))*100)}})
  }}>
    <p>{record.id} · {record.contact} · {money(record.due)} due</p>
    <label>Bank account<select name="accountId" required defaultValue=""><option value="" disabled>Choose account</option>
      {demo.accounts.map(a=><option key={a.id} value={a.id}>{a.name} ••{a.last4}</option>)}</select></label>
    <label>Date<input required name="date" type="date" min={record.date} defaultValue={record.date>asOf?record.date:asOf}/></label>
    <label>Amount (USD)<input required name="amount" type="number" step="0.01" min="0.01" max={record.due/100} defaultValue={(record.due/100).toFixed(2)}/></label>
    <p>Record a payment already made. This does not initiate a bank transfer.</p>
  </Editor>
}
