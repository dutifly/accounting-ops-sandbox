import type { Expense } from '../../contract'
import { categories, packaging } from '../../business/bookkeeping.mjs'

export { categories, packaging }
export const income = 'Sales of Product Income'
export const sales:Record<string,number> = { 'October 2026': 1840000, 'November 2026': 2260000 }
export type Month = keyof typeof sales
export const months = Object.keys(sales) as Month[]
export const comparison = 'Oct – Nov 2026 (Comparison)'
export type Period = Month | typeof comparison
export const forPeriod = (period:Period):Month[] => period === comparison ? months : [period]
export const dollars = (amount:number) => (amount/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
export const monthOf = (e:Expense) => new Date(e.date+'T00:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})
export const numberOf = (name:string) =>
  ['4010','5110','6120','6130','6140','6150','6160','6170','6180','6190','6200'][[income,...categories].indexOf(name)]
export const kind = (name:string) => name === packaging ? 'Cost of Goods Sold' : name === income ? 'Income' : 'Expenses'

export function balance(expenses:Expense[], name:string, period:Period) {
  const included = forPeriod(period)
  return name === income ? included.reduce((sum,m)=>sum+(sales[m] ?? 0),0) :
    expenses.filter(e=>e.category === name && included.includes(monthOf(e))).reduce((sum,e)=>sum+e.amount,0)
}

type Line = {label:string, style:'section'|'account'|'total'|'net', account?:string, values:number[]}
export function profitLoss(expenses:Expense[], columns:Period[]) {
  const lines:Line[] = []
  const sum = (name:string) => columns.map(p=>balance(expenses,name,p))
  const section = (label:string) => lines.push({label,style:'section',values:[]})
  const account = (name:string) => lines.push({label:numberOf(name)+'  '+name,style:'account',account:name,values:sum(name)})
  const total = (label:string, values:number[], style:'total'|'net'='total') => lines.push({label,style,values})
  const revenue = sum(income), cost = sum(packaging)
  const gross = revenue.map((v,i)=>v-cost[i])
  const overhead = categories.slice(1).reduce((prev,c)=>sum(c).map((v,i)=>v+prev[i]), columns.map(()=>0))
  const net = gross.map((v,i)=>v-overhead[i])
  section('Income')
  account(income)
  total('Total Income',revenue)
  section('Cost of Goods Sold')
  account(packaging)
  total('Total Cost of Goods Sold',cost)
  total('Gross Profit',gross,'net')
  section('Expenses')
  for (const c of categories.slice(1)) if (c === 'Consulting' || sum(c).some(Boolean)) account(c)
  total('Total Expenses',overhead)
  total('Net Operating Income',net,'net')
  total('Net Income',net,'net')
  return lines
}
