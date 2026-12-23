import readXlsxFile, { readSheet } from 'read-excel-file/browser'
import writeExcelFile from 'write-excel-file/browser'

export type Cell = string | number | boolean

const csv = (text: string): string[][] => {
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}

/** Reads the first sheet of an .xlsx (or a .csv) into objects keyed by lower-cased header. Empty rows are dropped. */
const toObjects = (raw: unknown[][]): Record<string, string>[] => {
  if (raw.length < 2) return []
  const head = raw[0].map(h => String(h ?? '').trim().toLowerCase())
  return raw.slice(1)
    .map(r => Object.fromEntries(head.map((h, i) => [h, r[i] == null ? '' : r[i] instanceof Date ? (r[i] as Date).toISOString().slice(0, 10) : String(r[i]).trim()])))
    .filter(o => Object.values(o).some(v => v !== ''))
}
export async function readTable(file: File): Promise<Record<string, string>[]> {
  return toObjects(/\.csv$/i.test(file.name) ? csv(await file.text()) : (await readSheet(file)) as unknown[][])
}
/** Reads every sheet of an .xlsx: sheet name (lower-cased) to rows. */
export async function readWorkbook(file: File): Promise<Record<string, Record<string, string>[]>> {
  const sheets = (await readXlsxFile(file)) as unknown as { sheet: string; data: unknown[][] }[]
  return Object.fromEntries(sheets.map(s => [s.sheet.trim().toLowerCase(), toObjects(s.data)]))
}
export interface SheetOut { name: string; header: string[]; rows: Cell[][] }
export async function saveWorkbook(fileName: string, sheets: SheetOut[]) {
  const cell = (v: Cell) => (typeof v === 'number' ? { value: v, type: Number } : { value: String(v), type: String })
  await writeExcelFile(sheets.map(s => ({
    sheet: s.name, columns: s.header.map(() => ({ width: 26 })),
    data: [s.header.map(h => ({ value: h, fontWeight: 'bold' as const, backgroundColor: '#e8eefc' })), ...s.rows.map(r => r.map(cell))],
  })) as never).toFile(fileName)
}

/** Downloads an .xlsx with a bold header row. */
export async function saveTable(fileName: string, header: string[], rows: Cell[][]) {
  const data = [
    header.map(h => ({ value: h, fontWeight: 'bold' as const, backgroundColor: '#e8eefc' })),
    ...rows.map(r => r.map(v => typeof v === 'number' ? { value: v, type: Number } : { value: String(v), type: String })),
  ]
  await writeExcelFile(data as never, { columns: header.map(() => ({ width: 24 })) } as never).toFile(fileName)
}

export const yes = (v: string | undefined, dflt = true) => (v == null || v === '' ? dflt : /^(y|yes|true|1|active)/i.test(v))
