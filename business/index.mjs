import { addStripe } from './stripe.mjs'
import { addCard3821 } from './card3821.mjs'
import { addContractors } from './contractors.mjs'
import { addCedarBills } from './cedar.mjs'
import { addPartialDeliveryScenario } from './purchaseOrders.mjs'
import { bookkeeping, addStatementMail } from './bookkeeping.mjs'
import { shop } from './shop.mjs'
import { shipstation } from './shipstation.mjs'
import { addExpensePayments, finance } from './finance.mjs'
import { office } from './office.mjs'
import { createPineLedger } from './pineBooks.mjs'
import { createXeroDemo } from './xeroDemo.mjs'

/** @returns {import('../contract').Store} */
export function createStore() {
  const retail = shop()
  const shipping = shipstation(retail.orders)
  const ledger = finance(retail.payouts)
  const desk = office(retail.orders, retail.returns, retail.refunds)
  const books = bookkeeping()
  const store = {
    qboStatementImports: [],
    statements: [],
    xeroDemo: createXeroDemo(),
    xeroPine: createPineLedger({}),
    ...retail,
    ...shipping,
    ...ledger,
    ...desk, ...books, mail: [...desk.mail, ...books.mail],
  }
  addCedarBills(store)
  addPartialDeliveryScenario(store)
  addStatementMail(store)
  addContractors(store)
  addCard3821(store)
  addExpensePayments(store)
  addStripe(store)
  return store
}
