import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../services/supabase/client'
import type { Stroke } from '../services/database/db'
import { drawStroke } from '../services/ink'

export default function WritingPad({ onBack }: { onBack: () => void }) {
  const [input, setInput] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('Enter the laptop code')
  const [color, setColor] = useState('#1a2a6c')
  const [page, setPage] = useState<{ w: number; h: number } | null>(null)

  const channelRef = useRef<RealtimeChannel | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const current = useRef<Stroke | null>(null)
  const pointer = useRef<number | null>(null)
  const scale = useRef(1)
  const lastSent = useRef(0)

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const k = scale.current * (window.devicePixelRatio || 1)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(k, 0, 0, k, 0, 0)
    for (const s of strokes.current) drawStroke(ctx, s, '#ffffff')
    if (current.current) drawStroke(ctx, current.current, '#ffffff')
  }, [])

  useEffect(() => {
    if (!code) return
    const channel = supabase.channel(`pad-${code}`)
    channel
      .on('broadcast', { event: 'size' }, ({ payload }) =>
        setPage(payload as { w: number; h: number }))
      .subscribe((state) => {
        setStatus(state === 'SUBSCRIBED' ? 'Connected' : state)
        if (state === 'SUBSCRIBED') {
          void channel.send({ type: 'broadcast', event: 'hello', payload: {} })
        }
      })
    channelRef.current = channel
    return () => { void supabase.removeChannel(channel) }
  }, [code])

  // Fits the pad to the phone, keeping the laptop page's shape
  useEffect(() => {
    const area = areaRef.current
    const canvas = canvasRef.current
    if (!area || !canvas || !page) return
    const observer = new ResizeObserver(() => {
      const k = Math.min(area.clientWidth / page.w, area.clientHeight / page.h)
      const ratio = window.devicePixelRatio || 1
      scale.current = k
      canvas.style.width = `${page.w * k}px`
      canvas.style.height = `${page.h * k}px`
      canvas.width = page.w * k * ratio
      canvas.height = page.h * k * ratio
      redraw()
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [page, redraw])

  async function send(event: string, payload: object) {
    const result = await channelRef.current?.send({ type: 'broadcast', event, payload })
    if (result !== 'ok') setStatus('Not sent. Check connection')
  }

  // Converts a touch on the phone into a position on the laptop page
  function pointAt(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - box.left) / scale.current, (e.clientY - box.top) / scale.current]
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== null) return
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    current.current = { points: [pointAt(e)], color, size: color === 'erase' ? 18 : 3 }
    redraw()
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current || !current.current) return
    current.current.points.push(pointAt(e))
    redraw()
    if (Date.now() - lastSent.current > 100) {
      lastSent.current = Date.now()
      void send('live', current.current)
    }
  }

  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current || !current.current) return
    const stroke = current.current
    pointer.current = null
    current.current = null
    strokes.current.push(stroke)
    redraw()
    void send('stroke', stroke)
  }

  return (
    <main className="black-pad">
      <div className="row">
        <button onClick={onBack}>←</button>
        <input value={input} placeholder="Code"
          onChange={(e) => setInput(e.target.value.toUpperCase().trim())} />
        <button onClick={() => setCode(input)}>Connect</button>
      </div>
      <div className="row">
        <button className={color !== 'erase' ? 'active' : ''}
          onClick={() => setColor('#1a2a6c')}>Pen</button>
        <button className={color === 'erase' ? 'active' : ''}
          onClick={() => setColor('erase')}>Eraser</button>
        <button onClick={() => {
          strokes.current.pop()
          redraw()
          void send('undo', {})
        }}>Undo</button>
        <button onClick={() => { strokes.current = []; redraw() }}>Clear pad</button>
        <span>{status}</span>
      </div>
      <div className="pad-area" ref={areaRef}>
        {page && (
          <canvas ref={canvasRef} className="pad-canvas"
            onPointerDown={start} onPointerMove={move}
            onPointerUp={end} onPointerCancel={end} />
        )}
      </div>
    </main>
  )
}