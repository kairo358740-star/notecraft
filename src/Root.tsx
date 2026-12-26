import { useState } from 'react'
import App from './App'
import WritingPad from './components/WritingPad'

export default function Root() {
  const [pad, setPad] = useState(false)
  if (pad) return <WritingPad onBack={() => setPad(false)} />
  return (
    <>
      <App />
      <button className="pad-button" onClick={() => setPad(true)}>Writing pad</button>
    </>
  )
}