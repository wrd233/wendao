import { useRef, useState } from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { marketScenes } from '../../../data/marketDao/story'
import { marketTitles, type MarketAct, type MarketBook, type MarketChoice } from '../../../engine/marketDao/pokerWorld'
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre'

interface Props {
  book: MarketBook
  act: MarketAct
  onChoice: (act: MarketAct, choice: MarketChoice) => Promise<boolean>
  onClose: () => void
}

// The theatre skips only to the same last beat. Neither skip, close nor a
// replay can select an answer on the player's behalf or issue a prize.
export default function MarketTale({ book, act, onChoice, onClose }: Props) {
  const scene = marketScenes[act]
  const [memory] = useState(book.choices[act])
  const [chosen, setChosen] = useState<MarketChoice>()
  const [warning, setWarning] = useState('')
  const writing = useRef(false)
  if (!book.acts.includes(act)) return null
  const reply = scene.replies.find(item => item.key === (memory ?? chosen))
  async function sign(key: MarketChoice) {
    if (writing.current || memory || chosen) return
    writing.current = true
    try {
      if (await onChoice(act, key).catch(() => false)) {
        setChosen(key)
        setWarning('')
        inkSynth.playChime(act)
        return
      }
    } finally { writing.current = false }
    setWarning('这一笔未能留住，请收卷再来。')
  }

  const end = reply && <button data-market-return type="button" onClick={onClose}>
    <b>{reply.label}</b><span>{reply.after}</span><small>{memory ? '旧约重温' : '已记入商册'} · 回到长案</small>
  </button>
  return <InkAvgTheatre volumeId={'market-' + act} title="夜渡三约" subtitle={marketTitles[act]}
    beats={scene.beats} mood={scene.mood} warning={warning}
    closeLabel="收卷" onClose={() => { if (!writing.current) onClose() }}
    choiceLabel={memory ? '当年所约' : scene.question} skipLabel={memory ? '看旧约' : undefined}
    result={chosen && <div className="ink-avg-tickets">{end}</div>}
    choices={memory ? end : scene.replies.map(item =>
      <button type="button" key={item.key} data-market-choice={item.key} onClick={() => sign(item.key)}>
        <b>{item.label}</b><span>{item.note}</span>
      </button>)} />
}
