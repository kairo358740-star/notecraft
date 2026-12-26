import { useState } from 'react'

const notebooks = ['Maths', 'Science', 'Ideas']

function App() {
  // "State" is data React remembers. Changing it redraws the screen.
  const [openNotebook, setOpenNotebook] = useState<string | null>(null)

  if (openNotebook) {
    return (
      <main className="screen">
        <header className="topbar">
          <button onClick={() => setOpenNotebook(null)}>← Back</button>
          <h1>{openNotebook}</h1>
        </header>
        <div className="page">Drawing area comes later</div>
      </main>
    )
  }

  return (
    <main className="screen">
      <header className="topbar">
        <h1>NoteCraft</h1>
      </header>
      <ul className="list">
        {notebooks.map((name) => (
          <li key={name}>
            <button className="card" onClick={() => setOpenNotebook(name)}>
              {name}
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App