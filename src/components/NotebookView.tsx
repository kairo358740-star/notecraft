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

  const pages = useLiveQuery(
    () => db.pages.where('notebookId').equals(notebook.id).sortBy('order'),
    [notebook.id]
  )

  // Give a new notebook its first page
  useEffect(() => {
    void db.transaction('rw', db.pages, async () => {
      const count = await db.pages.where('notebookId').equals(notebook.id).count()
      if (count === 0) await db.pages.add(makePage(notebook.id, 1))
    })
  }, [notebook.id])

  const total = pages?.length ?? 0

  async function addPage() {
    const last = pages?.[total - 1]
    if (!last) return
    await db.pages.add(makePage(notebook.id, last.order + 1))
    setIndex(total) // jump to the new page
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button onClick={onBack}>← Back</button>
        <h1>{notebook.title}</h1>
      </header>

      <div className="page">
        {pages?.[index] && (
          <DrawingCanvas key={pages[index].id} page={pages[index]} />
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
        <button
          onClick={() => {
            const page = pages?.[index]
            if (!page) return
            void db.pages.where('id').equals(page.id).modify((p) => {
              p.strokes = p.strokes?.slice(0, -1)
              p.updatedAt = Date.now()
              p.version += 1
            })
          }}
        >
          Undo
        </button>
        <button onClick={() => void addPage()}>+ Page</button>
      </nav>
    </main>
  )
}