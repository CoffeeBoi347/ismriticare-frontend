import { createContext, useCallback, useEffect, useRef, useState } from 'react'

export const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} })
export const NotificationContext = createContext({
  notifications: [],
  markRead: () => {},
  markAllRead: () => {},
  clearNotifications: () => {},
})

/**
 * Load data for a key. Pass key = null to skip.
 * Returns { data, error, loading, reload, setData }.
 * Data for the same key is kept while reloading (no flicker); a new key starts empty.
 */
export function useLoad(loader, key) {
  const loaderRef = useRef(loader)
  useEffect(() => { loaderRef.current = loader })
  const [tick, setTick] = useState(0)
  const [state, setState] = useState({ key: null, data: undefined, error: null })
  const stamp = key == null ? null : `${key}::${tick}`

  useEffect(() => {
    if (stamp == null) return undefined
    let alive = true
    loaderRef.current().then(
      (data) => { if (alive) setState({ key: stamp, data, error: null }) },
      (error) => { if (alive) setState((s) => ({ key: stamp, data: s.key?.startsWith(`${key}::`) ? s.data : undefined, error })) },
    )
    return () => { alive = false }
  }, [stamp, key])

  const sameKey = key != null && state.key?.startsWith(`${key}::`)
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), [])
  return {
    data: sameKey ? state.data : undefined,
    error: sameKey ? state.error : null,
    loading: key != null && state.key !== stamp,
    reload,
    setData,
  }
}
