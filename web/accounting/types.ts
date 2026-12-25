import type { MailHeaders } from '../../contract'

// Each customer has their own book. Dates use ISO local dates. Monetary fields use USD cents.
export type Client = { id:string; name:string; industry:string; contact:string; email:string; address:string; checking:string; card:string }
export type Account = 'checking' | 'card'
export type Movement = {id:string; date:string; account:Account; ref:string; party:string; memo:string; amount:number; documentId?:string} // outflow negative for either account
export type LineItem = {description:string; qty:number; rate:number; adjustment?:boolean}
export type Invoice = {id:string; date:string; due:string; ref:string; party:string; memo:string; total:number; paid:number; credited:number; lines:LineItem[]; documentId?:string}
export type Journal = {id:string; date:string; ref:string; memo:string; transactionId?:string; lines:{account:string; debit:number; credit:number}[]; documentId?:string}
// Document is immutable. Statements include dates+opening+closing and pull the period's movements.
export type SourceFile = {id:string; name:string; kind:'bill'|'invoice'|'receipt'|'credit'|'statement'; folder?:string; location?:string; from?:string; date:string; ref:string; party:string; amount:number; memo:string; due?:string; lines?:LineItem[]; account?:Account; start?:string; end?:string; opening?:number; closing?:number; version?:number}
export type Mail = MailHeaders & {id:string; thread:string; folder:'Inbox'|'Sent'|'Drafts'; date:string; time:string; from:string; to:string; subject:string; body:string; read:boolean; attachments:string[]}
export type Worksheet = {id:string; name:string; columns:string[]; rows:string[][]}
export type Books = {
  opening:Record<Account,number>; movements:Movement[]; bills:Invoice[]; invoices:Invoice[]
  journal:Journal[]; files:SourceFile[]; mail:Mail[]; sheets:Worksheet[]; cleared:string[]
}
export type AppId = 'books'|'bank'|'mail'|'drive'|'sheets'
export type AppProps = {
  client:Client; books:Books; app:AppId; section:string; id:string
  readOnly:boolean
  save:(edit:import('./edits').LedgerEdit)=>Promise<void>
}
export const AS_OF = '2026-11-30'
export const START = '2026-09-01'
export const clients:Client[] = [
 {id:'pine',name:'Pine & Trail',industry:'Outdoor retail',contact:'Jo Rivera',email:'jo@pineandtrail.example',address:'1805 Barton Springs Rd, Austin, TX 78704',checking:'4192',card:'3821'},
 {id:'maple',name:'Maple Dental',industry:'Dental practice',contact:'Leah Brooks',email:'leah@mapledental.example',address:'512 Laurel Ave, Portland, OR 97205',checking:'6053',card:'2754'},
 {id:'westbrook',name:'Westbrook Construction',industry:'Construction',contact:'Marcus Bell',email:'marcus@westbrookbuilds.example',address:'4708 Fulton Rd, Denver, CO 80216',checking:'9234',card:'6109'},
 {id:'harbor',name:'Harbor Coffee',industry:'Coffee & hospitality',contact:'Anita Park',email:'anita@harborcoffee.example',address:'213 Bay St, Seattle, WA 98101',checking:'1843',card:'9285'},
 {id:'summit',name:'Summit Consulting',industry:'Professional services',contact:'Chris Ellis',email:'chris@summitco.example',address:'322 Congress St, Boston, MA 02210',checking:'7304',card:'1408'}
]
