import type { StatementLine } from '../contract'
export type StatementAccount = {
  bank?: string, id: string, name: string, last4: string, closing: number, opening: number, disconnected: boolean, status: string,
  syncedBalance: number, synced: StatementLine[]
}
export const clientName: string
export const statementAccounts: StatementAccount[]
export const statementFilenames: readonly string[]
export const defaultBankRules: import('../contract').BankRule[]
