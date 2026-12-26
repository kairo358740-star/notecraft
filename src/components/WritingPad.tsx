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
  const [pointerMode, setPointerMode] = useState(false)
  const [inking, setInking] = useState(false)

  const channelRef = useRef<RealtimeChannel | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const current = useRef<Stroke | null>(null)
  const pointer = useRef<number | null>(null)
  const last = useRef<number[]>([0, 0])
  const held = useRef(false)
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

  // Sends at most about 10 updates a second
  function sendSoon(event: string, payload: object) {
    if (Date.now() - lastSent.current < 100) return
    lastSent.current = Date.now()
    void send(event, payload)
  }

  function pointAt(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - box.left) / scale.current, (e.clientY - box.top) / scale.current]
  }

  function begin(point: number[]) {
    current.current = { points: [point], color, size: color === 'erase' ? 18 : 3 }
    redraw()
  }

  function finish() {
    const stroke = current.current
    if (!stroke) return
    current.current = null
    strokes.current.push(stroke)
    redraw()
    void send('stroke', stroke)
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== null) return
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = pointAt(e)
    if (!pointerMode || held.current) begin(last.current)
    else void send('point', { x: last.current[0], y: last.current[1] })
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current) return
    last.current = pointAt(e)
    if (current.current) {
      current.current.points.push(last.current)
      redraw()
      sendSoon('live', current.current)
    } else {
      sendSoon('point', { x: last.current[0], y: last.current[1] })
    }
  }

  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current) return
    finish()
    pointer.current = null
  }

  function pressWrite(down: boolean) {
    held.current = down
    setInking(down)
    if (!down) finish()
    else if (pointer.current !== null) begin(last.current)
  }

  return (
    <main className="black-pad">
      <div className="pad-tools">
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
          <button onClick={() => { strokes.current = []; redraw() }}>Clear</button>
          <button onClick={() => void document.documentElement.requestFullscreen()}>
            Full screen
          </button>
          <button className={pointerMode ? 'active' : ''}
            onClick={() => { pressWrite(false); setPointerMode(!pointerMode) }}>
            Pointer
          </button>
        </div>
        <span>{status}</span>
        {pointerMode && (
          <button className={inking ? 'write active' : 'write'}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              pressWrite(true)
            }}
            onPointerUp={() => pressWrite(false)}
            onPointerCancel={() => pressWrite(false)}>
            Hold to write
          </button>
        )}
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