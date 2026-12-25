import { useId } from 'react'
import { SiteIcon as Icon } from '../SiteIcon'
import type { WindowState } from './webos/useWindowStore'

export function AppIcon({ id, size }: { id: WindowState['appId']; size: number }) {
  const gradient = useId()
  return <span aria-hidden="true" className="desktop__glyph" data-app={id} style={{ width: size, height: size }}>
    {id === 'browser' ? <svg viewBox="0 0 48 48">
      <rect x="1" y="1" width="46" height="46" rx="11" fill="#2758a1"/>
      <g fill="none" stroke="#fff" strokeWidth="2.2">
        <circle cx="24" cy="24" r="15"/>
        <ellipse cx="24" cy="24" rx="7" ry="15"/>
        <path d="M10 19h28M10 29h28"/>
      </g>
    </svg> : id === 'downloads' ? <svg viewBox="0 0 48 48">
      <defs>
        <linearGradient id={gradient} x2=".25" y2="1">
          <stop stopColor="#ffe998"/><stop offset="1" stopColor="#ffa80d"/>
        </linearGradient>
      </defs>
      <path d="M2 10q0-4 4-4h10q2 0 4 2l3 3h18q4 0 4 4v22q0 4-4 4H6q-4 0-4-4Z" fill="#ee940a"/>
      <rect x="6" y="13" width="35" height="22" rx="2" fill="#fffdf5"/>
      <path d="M2 16h40q4 0 4 4v18q0 4-4 4H6q-4 0-4-4Z" fill={'url(#' + gradient + ')'}/>
      <path d="M24 22v13m-6-6 6 6 6-6" stroke="#785015" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" fill="none"/>
    </svg> : id === 'accounting' ? <svg viewBox="0 0 48 48">
      <rect x="2" y="2" width="44" height="44" rx="11" fill="#184d42"/>
      <circle cx="32" cy="14" r="3.5" fill="#7dd3a8"/>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3">
        <path d="M10 29 21 12l11 17M25 29l6-9 7 9" stroke="#f6efe0"/>
        <path d="M11 35h10m6 0h10" stroke="#7dd3a8"/>
      </g>
    </svg> : id === 'file' ? <svg viewBox="0 0 48 48">
      <path fill="#fff" stroke="#9ca9bf" d="M8 3h21l11 11v31H8Z"/>
      <path fill="#b6d5fd" d="M29 3v11h11Z"/>
      <path stroke="#296bc5" d="M14 21h19M14 28h19M14 35h12" strokeWidth="3"/>
    </svg> : <Icon id={id}/>}
  </span>
}
