import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Sheet({ title, close, children }: {
  title: string; close: () => void; children: ReactNode
}) {
  const panel = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = panel.current!
    const previous = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  return <dialog ref={panel} className="h15-sheet" aria-labelledby={id}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="h15-round" aria-label="合卷" onClick={close}><X /></button>
      </header>
      <div data-local-scroll="" className="h15-sheet-scroll">{children}</div>
    </div>
  </dialog>
}

// A stationary silhouette and a nine-point arc. Stars trace actual completed
// strikes rather than looping with elapsed time; no automatic game actions.
export function Vista({ tag, title, caption, stars, children }: {
  tag: string; title: string; caption: ReactNode; stars?: number; children?: ReactNode
}) {
  return <section className="h15-vista" aria-label={title}>
    <div className="h15-paint" aria-hidden="true" />
    {stars !== undefined && <svg className="h15-arc" viewBox="0 0 360 160" aria-hidden="true">
      <path d="M34 154 A148 148 0 0 1 326 154" />
      <path d="M42 154 A140 140 0 0 1 318 154" strokeDasharray="1 6"/>
      {Array.from({ length: 9 }, (_, index) => {
        const angle = (index - 4) * Math.PI / 10
        return <g key={index}
          transform={'translate(' + (180 + 148 * Math.sin(angle)) + ',' + (178 - 148 * Math.cos(angle)) + ')'}
          className={stars > index ? 'h15-star-done' : stars === index ? 'h15-star-now' : ''}>
          <circle r={stars === index ? 9 : 6}/>
          <path d="M0 -5 3 0 0 5 -3 0 Z"/>
        </g>
      })}
    </svg>}
    <svg className="h15-peak" viewBox="0 0 340 158" aria-hidden="true">
      <path fill="#112124" stroke="#f2cd8b" strokeWidth="0.7"
        d="m0 152 38 -8 35 -17 17 -1 29 -12 7 -6 21 -5 12 -9 17 0 26 8 20 6 15 11 11 -4 27 17 50 5 20 23 -357 0Z" />
      <path fill="#183332" d="m59 158 53 -34 29 -9 -14 16 29 -24 7 -10 7 15 -23 31 3 -13 -30 27Zm122 0 -12 -52 29 15 16 23 -15 -5 36 19Z"/>
      <path fill="#071b1d" stroke="#fceac0" strokeWidth="0.9" strokeLinejoin="round"
        d="M165 23q-6 0 -4 -10 2 -5 7 -5l-1 -5q5 -3 7 5 8 1 5 15l3 9 9 6 7 26 -6 3 -4 -3 6 24 -4 -3 3 10 -16 3 -6 -5 -4 5 -24 -3 7 -19 -12 7 11 -25 8 -21 8 -6Z" />
      <path fill="#19383a" d="M160 38 171 28 178 53 175 70 171 91 170 58 159 86 164 60 151 77Z"/>
      <path stroke="#f6d393" strokeWidth="1" fill="none" d="m157 51 23 -3m-8 1q4 7 8 39m8 -51 -13 2m-21 3 -18 44m61 -29 19 33m-24 -26 14 -8"/>
      <path fill="#14252a" stroke="#e5c784" strokeWidth=".45"
        d="M174 15q-13 24 -21 14c-10 -8 -23 6 -40 1q17 9 34 3c19 -1 19 12 28 -12Z"/>
    </svg>
    <div className="h15-stamp">{tag}</div>
    <div className="h15-verse"><h2>{title}</h2><p>{caption}</p></div>
    {children}
  </section>
}
