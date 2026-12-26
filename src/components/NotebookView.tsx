import PhoneLink from './PhoneLink'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Notebook, type Page } from '../services/database/db'
import DrawingCanvas from './DrawingCanvas'

function makePage(notebookId: string, order: number): Page {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    notebookId,
    order,
    createdAt: now,
    updatedAt: now,
    version: 1,
    deletedAt: null,
  }
}

type Props = { notebook: Notebook; onBack: () => void }

export default function NotebookView({ notebook, onBack }: Props) {
  const [index, setIndex] = useState(0)
  const [size, setSize] = useState(3) // pen thickness
  const [color, setColor] = useState('#1a2a6c') // pen colour or eraser

  const pages = useLiveQuery(
    () => db.pages.where('notebookId').equals(notebook.id).sortBy('order'),
    [notebook.id]
  )

  useEffect(() => {
    void db.transaction('rw', db.pages, async () => {
      const count = await db.pages.where('notebookId').equals(notebook.id).count()
      if (count === 0) await db.pages.add(makePage(notebook.id, 1))
    })
  }, [notebook.id])

  const total = pages?.length ?? 0
  const page = pages?.[index]

  async function addPage() {
    const last = pages?.[total - 1]
    if (!last) return
    await db.pages.add(makePage(notebook.id, last.order + 1))
    setIndex(total)
  }

  async function undo() {
    if (!page) return
    await db.pages.where('id').equals(page.id).modify((p) => {
      p.strokes = p.strokes?.slice(0, -1)
      p.updatedAt = Date.now()
      p.version += 1
    })
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button onClick={onBack}>← Back</button>
        <h1>{notebook.title}</h1>
      </header>
      <PhoneLink pageId={page?.id} />

      <div className="pager">
        <button disabled={size <= 1} onClick={() => setSize(size - 1)}>−</button>
        <span>Pen size: {size}</span>
        <button disabled={size >= 12} onClick={() => setSize(size + 1)}>+</button>
        <button onClick={() => void undo()}>Undo</button>
      </div>

      <div className="pager">
        {['#111111', '#1a2a6c', '#c62828'].map((c) => (
          <button
            key={c}
            aria-label={`Pen colour ${c}`}
            className={color === c ? 'swatch active' : 'swatch'}
            style={{ background: c }}
            onClick={() => setColor(c)}
          />
        ))}
        <button
          className={color === 'erase' ? 'active' : ''}
          onClick={() => setColor('erase')}
        >
          Eraser
        </button>
      </div>

      <div className="page">
        {page && (
          <DrawingCanvas key={page.id} page={page} size={size} color={color} />
        )}
      </div>

      <nav className="pager">
        <button disabled={index === 0} onClick={() => setIndex(index - 1)}>
          Previous
        </button>
        <span>{index + 1} / {total || 1}</span>
        <button disabled={index >= total - 1} onClick={() => setIndex(index + 1)}>
          Next
        </button>
        <button onClick={() => void addPage()}>+ Page</button>
      </nav>
    </main>
  )
}