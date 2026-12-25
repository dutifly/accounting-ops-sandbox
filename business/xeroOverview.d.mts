export type XeroOverview = {
  cashFlow: { label:string, inflow:number, outflow:number }[]
  income:number
  expenses:number
  profitChangePercent:number
  watchlist: { code:string, name:string, month:number, ytd:number }[]
  claims: { name:string, initials:string, count:number, amount:number, payCount:number, payAmount:number }
}
export function createXeroOverview():XeroOverview
export function cashTotals(overview:XeroOverview):{inflow:number,outflow:number}
