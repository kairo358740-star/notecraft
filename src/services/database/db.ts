import { Dexie, type EntityTable } from 'dexie'

export type Notebook = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  version: number
  deletedAt: number | null
}

export type Page = {
  id: string
  notebookId: string   // which notebook it belongs to
  order: number        // page number
  createdAt: number
  updatedAt: number
  version: number
  deletedAt: number | null
}

export const db = new Dexie('notecraft') as Dexie & {
  notebooks: EntityTable<Notebook, 'id'>
  pages: EntityTable<Page, 'id'>
}

db.version(1).stores({ notebooks: 'id, createdAt' })
// Version 2 adds pages and keeps your existing notebooks
db.version(2).stores({ pages: 'id, notebookId' })