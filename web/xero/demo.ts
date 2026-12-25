import type { AppProps, XeroDemo } from '../../contract'
import { readOnly } from './common'

export { demoNumbers } from '../../business/xeroDemo.mjs'

// The banking views are shared with Pine. Keep all their demo writes within
// the same organization as the accounts used to render the view.
export function demoBooks(demo:XeroDemo, save:AppProps['save']) {
  const banks=demo.accounts.map(account=>({
    account,batch:demo.statements.find(batch=>batch.accountId===account.id)
  }))
  const saveBank:AppProps['save']=async action=>{
    if (readOnly) throw Error('This session is read-only.')
    switch (action.type) {
      case 'xero.demo':
        return save(action)
      case 'bank.add':
      case 'bank.rules':
      case 'statement.import':
      case 'statement.delete':
      case 'statement.redo':
      case 'statement.discuss':
      case 'statement.reconcile':
        return save({type:'xero.demo',action})
      default:
        throw Error('This action is unavailable for this organization.')
    }
  }
  return {banks,save:saveBank,bankRules:demo.bankRules}
}
