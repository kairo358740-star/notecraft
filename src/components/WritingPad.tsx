import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../services/supabase/client'
import type { Stroke } from '../services/database/db'
import DrawingCanvas from './DrawingCanvas'

export default function WritingPad({ onBack }: { onBack: () => void }) {
  const [input, setInput] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('Enter the laptop code')
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [color, setColor] = useState('#1a2a6c')
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!code) return
    const channel = supabase
      .channel(`pad-${code}`)
      .subscribe((state) => setStatus(state === 'SUBSCRIBED' ? 'Connected' : state))
    channelRef.current = channel
    return () => { void supabase.removeChannel(channel) }
  }, [code])

  async function send(event: string, payload: object) {
    const result = await channelRef.current?.send({ type: 'broadcast', event, payload })
    if (result !== 'ok') setStatus('Not sent. Check connection')
  }

  return (
    <main className="screen">
      <div className="row">
        <button onClick={onBack}>←</button>
        <input value={input} placeholder="Code"
          onChange={(e) => setInput(e.target.value.toUpperCase().trim())} />
        <button onClick={() => setCode(input)}>Connect</button>
      </div>
      <p>{status}</p>
      <div className="row">
        <button onClick={() => setColor('#1a2a6c')}>Pen</button>
        <button onClick={() => setColor('erase')}>Eraser</button>
        <button onClick={() => {
          setStrokes((s) => s.slice(0, -1))
          void send('undo', {})
        }}>Undo</button>
        <button onClick={() => setStrokes([])}>Clear pad</button>
      </div>
      <div className="page pad">
        <DrawingCanvas page={{ id: 'pad', strokes }} size={3} color={color}
          onStroke={(stroke) => {
            setStrokes((s) => [...s, stroke])
            void send('stroke', stroke)
          }} />
      </div>
    </main>
  )
}