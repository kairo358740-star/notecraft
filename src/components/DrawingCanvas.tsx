import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import { getStroke } from 'perfect-freehand'
import { db, type Page, type Stroke } from '../services/database/db'

const LEFT = 0
const TOP = 0

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const outline = getStroke(stroke.points, { size: stroke.size, thinning: 0 })
  ctx.beginPath()
  for (const [x, y] of outline) ctx.lineTo(x, y)
  ctx.fillStyle = stroke.color
  ctx.fill()
}

function pointAt(e: PointerEvent<HTMLCanvasElement>) {
  const box = e.currentTarget.getBoundingClientRect()
  return [e.clientX - box.left, e.clientY - box.top]
}

type Props = { page: Page; size: number }

export default function DrawingCanvas({ page, size }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const current = useRef<Stroke | null>(null)
  const pointer = useRef<number | null>(null)

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const ratio = window.devicePixelRatio || 1
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Only allow ink inside the writing area
    ctx.save()
    ctx.beginPath()
    ctx.rect(LEFT, TOP, canvas.clientWidth - LEFT, canvas.clientHeight - TOP)
    ctx.clip()
    page.strokes?.forEach((s) => drawStroke(ctx, s))
    if (current.current) drawStroke(ctx, current.current)
    ctx.restore()
  }, [page.strokes])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => {
      const ratio = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      redraw()
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [redraw])

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== null) return
    const [x, y] = pointAt(e)
    if (x < LEFT || y < TOP) return // ignore touches in the margins
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    current.current = { points: [[x, y]], color: '#1a2a6c', size }
    redraw()
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current || !current.current) return
    current.current.points.push(pointAt(e))
    redraw()
  }

  async function end(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current || !current.current) return
    const stroke = current.current
    pointer.current = null
    await db.pages.where('id').equals(page.id).modify((p) => {
      p.strokes = [...(p.strokes ?? []), stroke]
      p.updatedAt = Date.now()
      p.version += 1
    })
    if (current.current === stroke) current.current = null
  }

  return (
    <canvas
      ref={canvasRef}
      className="canvas"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(e) => void end(e)}
      onPointerCancel={(e) => void end(e)}
    />
  )
}