import { getStroke } from 'perfect-freehand'
import type { Stroke } from './database/db'

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, ink?: string) {
  const outline = getStroke(stroke.points, { size: stroke.size, thinning: 0 })
  const erase = stroke.color === 'erase'
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
  ctx.beginPath()
  for (const [x, y] of outline) ctx.lineTo(x, y)
  ctx.fillStyle = erase ? '#000000' : (ink ?? stroke.color)
  ctx.fill()
}