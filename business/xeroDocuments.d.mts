export type XeroDocument = {
  id:string, contact:string, ref:string, date:string, deadline:string, paid:number, due:number,
  sent?:boolean, received?:string, repeat?:string, billableTo?:string, project?:string,
  status:'draft'|'approval'|'awaiting'|'paid'|'repeating'
}
export const asOf: string
export function isPayroll(row:XeroDocument): boolean
export function createXeroDocuments(): { invoices:XeroDocument[], bills:XeroDocument[] }
