import { useEffect, useRef, useState } from 'react'
import { supabase } from '../services/supabase/client'
import { db, type Stroke } from '../services/database/db'
import { drawStroke } from '../services/ink'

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
    const channel = supabase.channel(`pad-${code}`)

    // Tells the phone what shape the laptop page is
    function sendSize() {
      const el = document.querySelector('.page')
      if (!el) return
      void channel.send({ type: 'broadcast', event: 'size',
        payload: { w: el.clientWidth, h: el.clientHeight } })
    }

    // Shows the line while it is still being written
    function preview(stroke: Stroke) {
      const ctx = document.querySelector<HTMLCanvasElement>('.canvas')?.getContext('2d')
      if (!ctx) return
      const ratio = window.devicePixelRatio || 1
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawStroke(ctx, stroke)
    }

    async function change(edit: (s: Stroke[]) => Stroke[]) {
      if (!target.current) return
      await db.pages.where('id').equals(target.current).modify((p) => {
        p.strokes = edit(p.strokes ?? [])
        p.updatedAt = Date.now()
        p.version += 1
      })
    }

    channel
      .on('broadcast', { event: 'hello' }, () => sendSize())
      .on('broadcast', { event: 'live' }, ({ payload }) => preview(payload as Stroke))
      .on('broadcast', { event: 'stroke' }, ({ payload }) =>
        void change((s) => [...s, payload as Stroke]))
      .on('broadcast', { event: 'undo' }, () =>
        void change((s) => s.slice(0, -1)))
      .subscribe((state) => {
        setStatus(state === 'SUBSCRIBED' ? 'Ready' : state)
        if (state === 'SUBSCRIBED') sendSize()
      })
    return () => { void supabase.removeChannel(channel) }
  }, [code])

  if (!code) return <button onClick={() => setCode(makeCode())}>Connect phone</button>
  return <p>Phone code: <strong>{code}</strong> ({status || 'Connecting'})</p>
}