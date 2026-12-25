export const statementPage: RegExp
export const businessPage: RegExp
export function isSite(path: string): boolean
export function xeroRoute(pathname: string, hash?: string): { pine: boolean, page: string, id?: string, tab?: string, invoiceId?: string } | undefined
export function xeroPath(pine: boolean, page?: string, search?: string): string
export function xeroApiBase(org: 'pth'|'wsc'): string
export function xeroOrg(host: string): 'pth'|'wsc'|undefined
export function businessPath(pathname: string): string
export function displayPath(pathname: string): string
