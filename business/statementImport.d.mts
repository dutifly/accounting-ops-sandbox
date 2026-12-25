import type { StatementAccount } from './statementAccounts.mjs'
import type { StatementLine } from '../contract'
export const headings: string[]
export const categories: string[]
export function parseStatement(account: StatementAccount, csv: string): { lines: StatementLine[], net: number, columns: string[] }
export function statementFields(line:string):string[]
