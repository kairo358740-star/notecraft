import { useEffect, useRef, useState } from 'react'
import { supabase } from '../services/supabase/client'
import { db, type Stroke } from '../services/database/db'

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),
    (n) => letters[n % letters.length]).join('')
}

export default function PhoneLink({ pageId }: { pageId?: string }) {
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('')
  const target = useRef(pageId)

  useEffect(() => { target.current = pageId }, [pageId])

  useEffect(() => {
    if (!code) return
    async function change(edit: (s: Stroke[]) => Stroke[]) {
      if (!target.current) return
      await db.pages.where('id').equals(target.current).modify((p) => {
        p.strokes = edit(p.strokes ?? [])
        p.updatedAt = Date.now()
        p.version += 1
      })
    }
    const channel = supabase
      .channel(`pad-${code}`)
      .on('broadcast', { event: 'stroke' }, ({ payload }) =>
        void change((s) => [...s, payload as Stroke]))
      .on('broadcast', { event: 'undo' }, () =>
        void change((s) => s.slice(0, -1)))
      .subscribe((state) => setStatus(state === 'SUBSCRIBED' ? 'Ready' : state))
    return () => { void supabase.removeChannel(channel) }
  }, [code])

  if (!code) return <button onClick={() => setCode(makeCode())}>Connect phone</button>
  return <p>Phone code: <strong>{code}</strong> ({status || 'Connecting'})</p>
}