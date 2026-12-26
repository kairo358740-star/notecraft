import { Dexie, type EntityTable } from 'dexie'

export type Notebook = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  version: number
  deletedAt: number | null
}

export type Stroke = {
  points: number[][]
  color: string
  size: number
}

export type Page = {
  id: string
  notebookId: string
  order: number
  createdAt: number
  updatedAt: number
  version: number
  deletedAt: number | null
  strokes?: Stroke[]   // the handwriting on this page
}

export const db = new Dexie('notecraft') as Dexie & {
  notebooks: EntityTable<Notebook, 'id'>
  pages: EntityTable<Page, 'id'>
}

db.version(1).stores({ notebooks: 'id, createdAt' })
db.version(2).stores({ pages: 'id, notebookId' })