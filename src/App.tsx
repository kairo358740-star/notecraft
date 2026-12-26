import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Notebook } from './services/database/db'

function App() {
  const [openNotebook, setOpenNotebook] = useState<Notebook | null>(null)
  const [title, setTitle] = useState('')

  // Re-reads the list whenever the database changes
  const notebooks = useLiveQuery(() =>
    db.notebooks.orderBy('createdAt').filter((n) => n.deletedAt === null).toArray()
  )

  async function addNotebook() {
    if (!title.trim()) return
    const now = Date.now()
    await db.notebooks.add({
      id: crypto.randomUUID(),
      title: title.trim(),
      createdAt: now,
      updatedAt: now,
      version: 1,
      deletedAt: null,
    })
    setTitle('')
  }

  async function renameNotebook(n: Notebook) {
    const newTitle = window.prompt('New name', n.title)?.trim()
    if (!newTitle) return
    await db.notebooks.update(n.id, {
      title: newTitle,
      updatedAt: Date.now(),
      version: n.version + 1,
    })
  }

  async function deleteNotebook(n: Notebook) {
    if (!window.confirm(`Delete "${n.title}"?`)) return
    // Mark as deleted instead of removing, so sync can pass it on later
    const now = Date.now()
    await db.notebooks.update(n.id, {
      deletedAt: now,
      updatedAt: now,
      version: n.version + 1,
    })
  }

  if (openNotebook) {
    return (
      <main className="screen">
        <header className="topbar">
          <button onClick={() => setOpenNotebook(null)}>← Back</button>
          <h1>{openNotebook.title}</h1>
        </header>
        <div className="page" />
      </main>
    )
  }

  return (
    <main className="screen">
      <header className="topbar">
        <h1>NoteCraft</h1>
      </header>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          void addNotebook()
        }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New notebook name"
        />
        <button type="submit">Add</button>
      </form>

      <ul className="list">
        {notebooks?.map((n) => (
          <li key={n.id} className="row">
            <button className="card" onClick={() => setOpenNotebook(n)}>
              {n.title}
            </button>
            <button onClick={() => void renameNotebook(n)}>Rename</button>
            <button onClick={() => void deleteNotebook(n)}>Delete</button>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App