import { defaultBankRules } from './statementAccounts.mjs'
import { createXeroOverview } from './xeroOverview.mjs'
import { createXeroDocuments } from './xeroDocuments.mjs'

export const demoNumbers = { checking: '132435465', savings: '987654321' }
export const demoAccounts = Object.entries(demoNumbers).map(([id, number]) => {
  const opening = id === 'checking' ? -6508 : 0
  return {
    id, name: id === 'checking' ? 'Checking Account' : 'Savings Account', last4: number.slice(-4),
    opening, closing: opening, synced: [], syncedBalance: opening,
    bank: 'Clearbend Bank', disconnected: true, status: 'No transactions imported',
  }
})
export const widgetIds = [
  'checking', 'savings', 'invoices', 'bills', 'tasks', 'payments', 'cash', 'profit', 'expenses', 'watchlist',
]

function initialStatement() {
  const payees = ['Ridgeway University', 'City Limousines', 'Bayside Club', 'Port & Phillips',
    'Metro Printing', 'Central City Parking', 'ABC Furniture']
  const amounts = [250000,-3575,44100,-3820,-7330,-1600,9100,162000,-750,36000,-2480,-600,-2390,12000,
    75000,-3260,24540,-2740,-6480,-1800,12000,99000,-7120,42400,-8390,-9360,-900,2000]
  amounts.push(655510 - amounts.reduce((sum, v) => sum + v, 0))
  const lines = amounts.map((amount, i) => ({
    // Published bank-match examples look up these statement references across resets.
    amount, payee: payees[i % payees.length], reference: 'DCU-' + (101 + i),
    description: amount > 0 ? 'Direct deposit' : 'Card purchase',
    date: new Date(Date.UTC(2026, 10, 11 + i)).toISOString().slice(0, 10),
  }))
  return { id: 'demo-checking', accountId: 'checking', filename: 'Checking Account.csv', start: lines[0].date,
    end: lines.at(-1).date, closing: 649002, lines }
}

// A reset must rebuild the entire demo without sharing mutable records across workspaces.
export function createXeroDemo() {
  return {
    accounts: structuredClone(demoAccounts),
    overview: createXeroOverview(),
    // The reference company has no quotes. Order details are synthetic, in USD cents.
    quotes: [],
    purchaseOrders: [
      {id:'PO-0006',contact:'Central Copiers',date:'2026-12-12',status:'draft',total:36200},
      {id:'PO-0005',contact:'ABC Furniture',date:'2026-12-09',status:'approved',total:82500},
      {id:'PO-0004',contact:'Bayside Wholesale',date:'2026-12-08',status:'approved',total:46000},
      {id:'PO-0003',contact:'Capital Cab Co',date:'2026-12-05',status:'approved',total:24200},
      {id:'PO-0002',contact:'Metro Printing',date:'2026-12-02',status:'approved',total:36700},
      {id:'PO-0001',contact:'Bayside Club',date:'2026-11-30',status:'approved',total:13000},
    ],
    contactGroups: {
      customers: ['Ridgeway University', 'Bayside Club', 'City Limousines'],
      suppliers: ['Port & Phillips', 'ABC Furniture', 'Metro Printing'],
      contractors: ['Metro Printing'],
      training: ['Ridgeway University'],
    },
    statements: [initialStatement()],
    bankRules: structuredClone(defaultBankRules),
    layout: { order: [...widgetIds], hidden: [], compact: [] },
    tasks: [],
    ...createXeroDocuments(),
  }
}
