import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.mjs?worker&url'
import license from 'pdfjs-dist/LICENSE?raw'
import type { DesktopFile } from './storage'
import './pdf.css'

// Emit a same-origin .js worker through Vite. The sandbox serves no .mjs assets.
GlobalWorkerOptions.workerSrc = workerUrl

export default function PdfPreview({ file }: { file: DesktopFile }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>()
  const [pageNumber, setPageNumber] = useState(1)
  const [page, setPage] = useState<PDFPageProxy>()
  const [error, setError] = useState(false)
  const [zoom, setZoom] = useState<number | 'page' | 'width'>('page')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const area = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const notice = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let task: ReturnType<typeof getDocument> | undefined
    let active = true
    file.blob.arrayBuffer().then(async data => {
      if (!active) return
      task = getDocument({ data, isEvalSupported: false, useSystemFonts: true })
      const doc = await task.promise
      if (active) setPdf(doc)
    }).catch(() => { if (active) setError(true) })
    return () => {
      active = false
      void task?.destroy()
    }
  }, [file.blob])

  useEffect(() => {
    if (!pdf) return
    let active = true
    setPage(undefined)
    pdf.getPage(pageNumber).then(p => {
      if (active) setPage(p)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [pdf, pageNumber])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) setSize({ width, height })
    })
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])

  // Measure the actual file window, including when it is snapped or maximized.
  const base = page?.getViewport({ scale: 1 })
  const fitWidth = base ? size.width / base.width : 0
  const fitPage = base ? Math.min(fitWidth, size.height / base.height) : 0
  const scale = zoom === 'page' ? fitPage : zoom === 'width' ? fitWidth : zoom

  useEffect(() => {
    if (!page || !scale || !sheet.current) return
    const target = sheet.current!
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    // Keep small text crisp while bounding allocations on large displays.
    const ratio = Math.min(Math.max(2, window.devicePixelRatio), Math.sqrt(8e6 / (viewport.width * viewport.height)))
    canvas.width = Math.ceil(viewport.width * ratio)
    canvas.height = Math.ceil(viewport.height * ratio)
    canvas.style.width = viewport.width + 'px'
    canvas.style.height = viewport.height + 'px'
    canvas.setAttribute('aria-label', file.name + ' · Page ' + page.pageNumber)
    const paint = page.render({
      canvasContext: canvas.getContext('2d')!, viewport, transform: [ratio, 0, 0, ratio, 0, 0],
    })
    const text = document.createElement('div')
    text.className = 'df-pdf-text'
    text.style.setProperty('--scale-factor', String(scale))
    const layer = new TextLayer({ container: text, viewport, textContentSource: page.streamTextContent() })
    let active = true
    Promise.all([paint.promise, layer.render()]).then(() => {
      if (active) target.replaceChildren(canvas, text)
    }).catch(() => { if (active) setError(true) })
    return () => {
      active = false
      paint.cancel()
      layer.cancel()
    }
  }, [file.name, page, scale])

  return <>
    <div className="df-pdf-tools">
      <button aria-label="Previous page" title="Previous page" disabled={pageNumber === 1}
        onClick={() => setPageNumber(pageNumber - 1)}>‹</button>
      <span>{pageNumber} / {pdf?.numPages ?? '…'}</span>
      <button aria-label="Next page" title="Next page" disabled={!pdf || pageNumber === pdf.numPages}
        onClick={() => setPageNumber(pageNumber + 1)}>›</button>
      <button aria-label="Zoom out" title="Zoom out" disabled={!scale || scale <= .2}
        onClick={() => setZoom(scale / 1.25)}>−</button>
      <span>{Math.round(scale * 72 / 96 * 100)}%</span>
      <button aria-label="Zoom in" title="Zoom in" disabled={!scale || scale >= 4}
        onClick={() => setZoom(scale * 1.25)}>+</button>
      <button aria-pressed={zoom === 'page'} onClick={() => setZoom('page')}>Fit page</button>
      <button aria-pressed={zoom === 'width'} onClick={() => setZoom('width')}>Fit width</button>
      <button title="PDF.js license" onClick={() => notice.current?.showModal()}>PDF.js</button>
    </div>
    <div className="df-pdf-page" ref={area}>
      {error ? <span>PDF preview unavailable. Export to device to view the file.</span> :
        <div className="df-pdf-sheet" key={pageNumber} ref={sheet}/>}
    </div>
    <dialog className="df-pdf-notice" ref={notice}>
      <form method="dialog"><strong>PDF.js · Copyright 2024 Mozilla Foundation</strong><button>Close</button></form>
      <pre>{license}</pre>
    </dialog>
  </>
}
