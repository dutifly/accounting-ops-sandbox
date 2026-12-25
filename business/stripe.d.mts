import type { Store, StripeDeposit, StripeTransaction } from '../contract'

export function stripeSettlement(store: Store, reference?: string): {
  bank: StripeDeposit
  payout: Store['stripePayouts'][number] & { revision: number }
  charges: StripeTransaction[]
  fee: number
  refund: number
  refundId: string
} | undefined
