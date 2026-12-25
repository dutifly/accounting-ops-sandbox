// An embedded URL opened directly still behaves like an ordinary website.
export function desktopHost(): Window | undefined {
  if (window.parent === window || window.parent !== window.top ||
      new URLSearchParams(location.search).get('embedded') !== '1') return
  try {
    if (location.origin !== 'null' && window.parent.location.origin === location.origin) {
      return window.parent
    }
  } catch {
    // Cross-origin or opaque frames cannot access a desktop's file store.
  }
}

export function postFile(host: Window, name: string, blob: Blob, preview: boolean) {
  // One reply port per export avoids confusing simultaneous downloads of the same file.
  const { port1, port2 } = new MessageChannel()
  const timer = window.setTimeout(() => {
    port1.close()
    window.alert('The desktop did not confirm receipt of ' + name + '. Check Downloads before retrying.')
  }, 10_000)
  function close() {
    window.clearTimeout(timer)
    port1.close()
  }
  port1.onmessage = event => {
    close()
    if (event.data?.ok !== true) window.alert('The desktop could not receive ' + name + '. Please try again.')
  }
  try {
    host.postMessage({ type: 'sandbox:file', name, blob, preview }, location.origin, [port2])
  } catch (error) {
    close()
    port2.close()
    throw error
  }
}

export function downloadCsv(name: string, text: string) {
  const filename = name + '.csv'
  try {
    const blob = new Blob(['\uFEFF', text, '\r\n'], { type: 'text/csv;charset=utf-8' })
    const host = desktopHost()
    if (host) return postFile(host, filename, blob, false)

    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    try {
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
    } finally {
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  } catch (error) {
    console.error('CSV export failed', error)
    window.alert('Could not export ' + filename + '. Please try again.')
  }
}
