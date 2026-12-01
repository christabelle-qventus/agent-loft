import { useEffect, useState, useCallback } from 'react'

// Fetch /api/state once, then refetch whenever the watch server pushes an SSE
// "updated" event. `connected` tracks the SSE link.
export function useLoftState() {
  const [state, setState] = useState(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    try {
      const res = await fetch('/api/state')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setState(await res.json())
      setError(null)
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    refetch()
    let es
    try {
      es = new EventSource('/events')
      es.onopen = () => { setConnected(true); refetch() } // catch server restarts
      es.onerror = () => setConnected(false)
      es.addEventListener('updated', refetch)
    } catch { /* SSE unsupported; manual refetch only */ }
    // Safety-net poll: if the SSE link silently drops, the UI still stays fresh.
    const poll = setInterval(refetch, 15000)
    return () => { if (es) es.close(); clearInterval(poll) }
  }, [refetch])

  return { state, connected, error, refetch }
}
