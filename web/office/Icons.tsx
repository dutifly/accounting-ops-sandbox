const paths = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  trash: 'M3 6h18M10 3h4M6 6l1 15h10l1-15M10 10v7M14 10v7',
  unread: 'M3 6h18v13H3zM3 6l9 7 9-7',
  compose: 'M16 4l4 4M4 20l5-1L21 7l-4-4L5 15z',
  inbox: 'M3 13h5l2 3h4l2-3h5M3 13l3-9h12l3 9v7H3z',
  sent: 'M3 4l18 8-18 8 2-8zM5 12h16',
  draft: 'M6 3h8l4 4v14H6zM14 3v5h4',
  search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  back: 'M20 12H4m7-7-7 7 7 7',
  close: 'M6 6l12 12M6 18 18 6',
  forward: 'M14 5l7 6-7 6v-4c-6 0-8 1-11 5 1-6 4-9 11-9z',
  reply: 'M10 5l-7 6 7 6v-4c6 0 8 1 11 5-1-6-4-9-11-9z',
  sheet: 'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16',
  check: 'M4 12l5 5L20 6',
}
export function Icon({name, size = 20}: {name: keyof typeof paths; size?: number}) {
  return <svg width={size} height={size} fill="none" viewBox="0 0 24 24" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]}/>
  </svg>
}

export function Search({value, label, change}: {value:string; label:string; change:(text:string)=>void}) {
  return <div className="office-search">
    <Icon name="search" />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={e => change(e.target.value)}/>
    {value && <button type="button" aria-label="Clear search" onClick={() => change('')}><Icon name="close" size={17}/></button>}
  </div>
}
