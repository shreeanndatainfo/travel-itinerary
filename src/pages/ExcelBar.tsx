import { useRef, useState } from 'react'
import { Download, FileSpreadsheet, Upload } from 'lucide-react'

interface Props {
  onFile: (f: File) => Promise<{ summary: string; errors: string[] }>
  onTemplate: () => Promise<void>
  onExport: () => Promise<void>
  hint: string
}
export default function ExcelBar({ onFile, onTemplate, onExport, hint }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<{ summary: string; errors: string[] } | null>(null)
  const pick = async (f?: File) => {
    if (!f) return
    setBusy(true); setRes(null)
    try { setRes(await onFile(f)) } catch (e) { setRes({ summary: 'Could not read the file', errors: [(e as Error).message] }) }
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <div className="card excel">
      <div className="excel-head">
        <span className="ico"><FileSpreadsheet size={22} /></span>
        <div><b>Bulk update with Excel</b><p className="muted">{hint}</p></div>
        <div className="row" style={{ marginLeft: 'auto' }}>
          <button className="secondary" onClick={onTemplate}><Download size={16} />Template</button>
          <button className="secondary" onClick={onExport}><Download size={16} />Export current</button>
          <button disabled={busy} onClick={() => input.current?.click()}><Upload size={16} />{busy ? 'Importing…' : 'Upload Excel'}</button>
          <input ref={input} type="file" hidden accept=".xlsx,.csv" onChange={e => pick(e.target.files?.[0])} />
        </div>
      </div>
      {res && <div className="excel-res">
        <p className={res.errors.length ? '' : 'ok'}><b>{res.summary}</b></p>
        {res.errors.length > 0 && <ul>{res.errors.slice(0, 8).map((e, i) => <li key={i}>{e}</li>)}{res.errors.length > 8 && <li>…and {res.errors.length - 8} more</li>}</ul>}
      </div>}
    </div>
  )
}
