import { Dexie, type EntityTable } from 'dexie'

export type Notebook = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  version: number            // these last two help with sync later
  deletedAt: number | null
}

export const db = new Dexie('notecraft') as Dexie & {
  notebooks: EntityTable<Notebook, 'id'>
}

// Lists the fields we search or sort by
db.version(1).stores({ notebooks: 'id, createdAt' })