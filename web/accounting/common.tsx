import type { AppId } from './types'

export function link(clientId: string, app: AppId, section = '', id = '') {
  const parts = [clientId, app]
  if (section || id) parts.push(section)
  if (id) parts.push(id)
  return '#' + parts.map(encodeURIComponent).join('/')
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (cents: number) => usd.format(cents / 100)
