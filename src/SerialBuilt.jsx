import { useEffect, useState } from 'react'
import { builtLabel, loadSerialRules } from './serialDecoder'

// Small line under a serial box: "Built: March 2014 (from serial)".
// onUse(year, month) — when given, shows a "Use" link that fills the manufacture date fields.
export default function SerialBuilt({ brand, serial, onUse, style }) {
  const [, bump] = useState(0)
  useEffect(() => { loadSerialRules().then(() => bump((n) => n + 1)) }, [])
  if (!serial || String(serial).trim().length < 4) return null
  const b = builtLabel(brand, serial)
  if (!b) return null
  const d = b.decoded
  return (
    <div style={{ fontSize: 12.5, marginTop: 3, color: b.ok ? '#1E6B3A' : '#8A6D0B', fontWeight: b.ok ? 700 : 500, ...style }}>
      {b.text}
      {b.ok && onUse && (
        <>
          {' '}
          <button type="button" onClick={() => onUse(d.year, d.month)}
            style={{ background: 'none', border: 'none', padding: 0, color: '#215F9A', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', fontWeight: 600 }}>
            Use as manufacture date
          </button>
        </>
      )}
    </div>
  )
}
