// Adapted from Martin-R-D/WebOS. See webos/NOTICE.txt for revision and MIT license.
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import Browser from './Browser'
import { Downloads, FileViewer, type DesktopFile } from './files'
import { AppIcon } from './AppIcon'
import { Taskbar } from './Taskbar'
import { Window } from './webos/Window'
import { cx, useCompact } from './webos/helpers'
import { TASKBAR_HEIGHT, useWindowStore, type Launcher, type WindowState } from './webos/useWindowStore'
import notice from './webos/NOTICE.txt?raw'
import './desktop.css'

const apps: Record<Launcher, { label: string; site?: string }> = {
  browser: { label: 'Browser' },
  accounting: { label: 'Accounting', site: 'pine/books' },
  stripe: { label: 'Payments', site: 'store/stripe' },
  shopify: { label: 'Store Admin', site: 'store/shopify' },
  shipstation: { label: 'Shipping Desk', site: 'store/shipstation' },
  quickbooks: { label: 'Cloud Ledger', site: 'store/quickbooks' },
  xero: { label: 'Business Books', site: 'store/xero' },
  bank: { label: 'Bank', site: 'store/bank' },
  gmail: { label: 'Work Webmail', site: 'store/gmail' },
  drive: { label: 'Document Vault', site: 'pine/drive' },
  sheets: { label: 'Work Sheets', site: 'store/sheets' },
  downloads: { label: 'Downloads' },
}
const shortcuts = Object.keys(apps) as Launcher[]

function launch(appId: Launcher) {
  const { openWindow, windows, restoreWindow } = useWindowStore.getState()
  const folder = appId === 'downloads'
  if (folder) {
    const existing = windows.find(w => w.appId === appId)
    if (existing) return restoreWindow(existing.id)
  }
  openWindow({
    appId, title: apps[appId].label,
    width: Math.min(folder ? 820 : 1440, Math.max(480, window.innerWidth - 164)),
    height: Math.min(folder ? 540 : 940, Math.max(300, window.innerHeight - TASKBAR_HEIGHT - 64)),
  })
}

function openFile(file: DesktopFile) {
  useWindowStore.getState().openWindow({
    appId: 'file', title: file.name, file,
    width: Math.min(960, window.innerWidth * .88),
    height: Math.min(900, (window.innerHeight - TASKBAR_HEIGHT) * .89),
  })
}

// Preserve the browser, frame and document instances while their windows move.
const WindowContent = memo(function WindowContent({ id, appId, file }: {
  id: string; appId: WindowState['appId']; file?: DesktopFile
}) {
  if (appId === 'file') return file && <FileViewer file={file}/>
  if (appId === 'downloads') return <Downloads onOpenFile={openFile}/>
  return <Browser initialSite={apps[appId].site}
    onFocus={() => useWindowStore.getState().focusWindow(id)}
    onTitleChange={title => useWindowStore.getState().setTitle(id, title + ' — Browser')}
    onOpenFile={openFile} onDownloads={() => launch('downloads')}/>
})

export default function Desktop() {
  const compact = useCompact()
  const windows = useWindowStore(s => s.windows)
  const fitViewport = useWindowStore(s => s.fitViewport)
  const [selectedId, setSelectedId] = useState<Launcher>()
  const [startOpen, setStartOpen] = useState(false)
  const about = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const previous = document.title
    document.title = 'Accounting Ops · Desktop'
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStartOpen(false)
    }
    window.addEventListener('keydown', dismiss)
    window.addEventListener('resize', fitViewport)
    return () => {
      document.title = previous
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('resize', fitViewport)
    }
  }, [fitViewport])

  function open(id: Launcher) {
    setStartOpen(false)
    setSelectedId(undefined)
    launch(id)
  }

  return <main className="desktop" aria-label="Desktop"
    style={{ '--taskbar-height': TASKBAR_HEIGHT + 'px' } as CSSProperties}
    onPointerDownCapture={e => {
      if (!(e.target as Element).closest('.desktop__icon')) setSelectedId(undefined)
    }}>
    <div className="desktop__icons">
      {shortcuts.map(id => <button
        key={id}
        className={cx('desktop__icon', selectedId === id && 'desktop__icon--selected')}
        title={(compact ? 'Open ' : 'Double-click to open ') + apps[id].label}
        onClick={e => {
          if (compact || !e.detail || e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') open(id)
          else setSelectedId(id)
        }}
        onDoubleClick={() => { if (!compact) open(id) }}>
        <AppIcon id={id} size={44}/>
        <span>{apps[id].label}</span>
      </button>)}
    </div>
    <div className="desktop__windows">
      {windows.map(w => <Window key={w.id} win={w}>
        <WindowContent id={w.id} appId={w.appId} file={w.appId === 'file' ? w.file : undefined}/>
      </Window>)}
    </div>
    {startOpen && <>
      <div className="desktop__dismiss" onPointerDown={() => setStartOpen(false)}/>
      <section className="desktop__start" aria-label="Start menu">
        <h2>Pinned</h2>
        <div>{shortcuts.map(id => <button key={id} onClick={() => open(id)}>
          <AppIcon id={id} size={34}/>{apps[id].label}
        </button>)}</div>
        <footer>
          <span>Accounting Ops</span>
          <button onClick={() => { setStartOpen(false); about.current?.showModal() }}>About</button>
        </footer>
      </section>
    </>}
    <Taskbar startOpen={startOpen}
      onToggleStart={() => setStartOpen(value => !value)}
      onDismiss={() => setStartOpen(false)} onLaunch={open}/>
    <dialog ref={about} className="desktop__about">
      <h2>About this desktop</h2>
      <p>Use synthetic data only. Downloads stay in this browser unless you export them to your device.</p>
      <pre>{notice}</pre>
      <form method="dialog"><button>Close</button></form>
    </dialog>
  </main>
}
