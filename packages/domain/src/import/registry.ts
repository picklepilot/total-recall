import type { FileImportAdapter } from './types'
import {
  LETTERBOXD_DIARY_SOURCE,
  parseLetterboxdDiaryCsv,
} from './adapters/letterboxd-diary'

export { LETTERBOXD_DIARY_SOURCE, parseLetterboxdDiaryCsv }

export const letterboxdDiaryCsvAdapter: FileImportAdapter = {
  id: LETTERBOXD_DIARY_SOURCE,
  label: 'Letterboxd diary',
  kind: 'file',
  description:
    'Upload diary.csv from your Letterboxd export zip (Settings → Export your data).',
  widgetsGenerated: ['link', 'starRating'],
  fileExtensions: ['.csv'],
  mimeTypes: ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  parseFile: parseLetterboxdDiaryCsv,
}

export const fileImportAdapters: FileImportAdapter[] = [letterboxdDiaryCsvAdapter]

export function getFileImportAdapter(id: string): FileImportAdapter | undefined {
  return fileImportAdapters.find((adapter) => adapter.id === id)
}
