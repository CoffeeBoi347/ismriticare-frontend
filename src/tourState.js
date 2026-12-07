import { useEffect, useState } from 'react'

export function useGuidedTour(me) {
  const isDemo = me.email?.toLowerCase().endsWith('@ismriticare.demo')
  const key = `ismriti-tour-started:${me.user_id}`
  const [open, setOpen] = useState(() => isDemo && !localStorage.getItem(key))

  useEffect(() => {
    if (open && isDemo) localStorage.setItem(key, 'true')
  }, [isDemo, key, open])

  return [open, setOpen]
}
