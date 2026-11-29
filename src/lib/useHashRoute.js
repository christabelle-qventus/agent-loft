import { useEffect, useState } from 'react'

// Tiny hash router: returns the path after '#/', e.g. "loft" or "review/sess1".
export function useHashRoute() {
  const read = () => (window.location.hash.replace(/^#\/?/, '') || 'loft')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
