import { useEffect, useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import {
  ghostView, PRESSURE_DEMON, type GhostLotView, type GhostReceipt,
} from '../../../engine/ghostMarketEngine';
import { actGhost } from '../../../store/marketActions';
import { useWorldStore } from '../../../store/worldStore';
import { formatDuration } from '../../../utils/format';
import { CharacterWhisper } from '../crafts/CharacterWhisper';
import { CraftCueText } from '../crafts/CraftCueText';
import { NightArtifact, NightRiver } from './NightArt';
import './marketStage.css';

type View = ReturnType<typeof ghostView>;
type Choice = 'browse' | 'bid' | 'pressure' | 'memory';
const quality = { true: '真迹', fake: '赝品', flawed: '残宝', legend: '绝珍' };
const marks = { jade: '真', red: '破', grey: '疑' };
const numerals = ['壹', '贰', '叁', '肆'];

function Opening({ enter }: { enter: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(enter, 1950);
    return () => window.clearTimeout(timer);
  }, [enter]);
  return <div className="nm-opening" data-night="opening">
    <button type="button" data-night="skip" onClick={enter} aria-label="跳过启市演出">
      <span className="nm-script">子时一灯渡，江上百珍来。</span>
      <strong>夜渡鬼市</strong>
      <span className="nm-seal">开市</span>
      <small>轻触跳过 ›</small>
    </button>
  </div>;
}

function Clues({ lot }: { lot: GhostLotView }) {
  return <ol className="nm-clues" data-night="clues" aria-label="鉴照所得">
    {lot.clues.map(({ tone, source }, i) => (
      <li key={i} data-tone={tone}><i>{marks[tone]}</i>{source}</li>
    ))}
  </ol>;
}

// Before inspection, never infer a real quality or outcome from the masked shape.
function Aside({ lot }: { lot: GhostLotView }) {
  const clues = lot.inspected && !lot.closed;
  // A long appraisal belongs above the object, never over the bid or buy seal.
  return <CharacterWhisper anchor="item" name={lot.name} label={(clues ? '细看' : '听闻') + lot.name}
    triggerClassName={clues ? 'nm-reading-note' : 'nm-rumor'}
    text={<>
      {lot.rumor}
      {clues && lot.clues.map(({ tone, source, text }, i) => <span key={i}>
        {'\n'}{source} · {tone === 'grey' ? text : <CraftCueText kind={tone === 'jade' ? 'benefit' : 'risk'}>{text}</CraftCueText>}
      </span>)}
      {'\n'}<span data-night="dialogue">{lot.seller}：「{lot.dialogue}」</span>
      {lot.auction && lot.inspected && lot.rivals.map(r => <span key={r.name}>{'\n'}{r.name}：「{r.quote}」</span>)}
    </>}>{clues ? '细看' : '听闻'}</CharacterWhisper>;
}

function Unveil({ lot, receipt, next }: { lot: GhostLotView; receipt: GhostReceipt; next: () => void }) {
  return <div className="nm-unveil" data-night="reveal" role="status">
    <p className="nm-label"><span className="nm-seal">{quality[receipt.quality]}</span>
      {receipt.method === 'pressure' ? '威压截拍' : receipt.method === 'bid' ? '落槌得宝' : '拭尘显真'}
      <span className="nm-price"><CraftCueText kind="number">{receipt.paid} 石</CraftCueText></span></p>
    <div className="nm-host">
      <h3>{receipt.name}</h3>
      <CharacterWhisper anchor="item" name={receipt.name} label="细看来历笺" triggerClassName="nm-reading-note"
        text={<span data-night="poem">{receipt.poem + '\n「' + receipt.dialogue + '」'}</span>}>细看</CharacterWhisper>
    </div>
    <p className="nm-reward"><CraftCueText kind="benefit">入囊 · {receipt.reward}</CraftCueText></p>
    {receipt.method === 'pressure' && <p className="nm-warning"><CraftCueText kind="risk">心魔 +{PRESSURE_DEMON} · 鬼市结怨</CraftCueText></p>}
    {receipt.method === 'bid' && <p className="nm-minor">{lot.rivals.map(r => r.name + ' ' + r.bid + ' 石').join(' · ')}</p>}
    <button type="button" className="nm-button nm-main" data-night="close" onClick={next}>另看他物</button>
  </div>;
}

function UnderTheLamp({ view, stones, now }: { view: View; stones: number; now: number }) {
  const { lots, session } = view;
  const [opening, setOpening] = useState(!view.opened);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<Choice>('browse');
  const [bidIndex, setBidIndex] = useState(1);
  const [failed, setFailed] = useState(false);
  const [flare, setFlare] = useState(false);
  const reading = useRef<HTMLDivElement>(null);
  const entered = useRef(false);
  const lot = lots[index];
  const bid = lot.bids[bidIndex];
  const introDone = useRef(() => setOpening(false));

  useEffect(() => {
    if (!view.opened && !entered.current) {
      entered.current = true;
      setFailed(!actGhost({ kind: 'open', session }));
    }
  }, [session, view.opened]);

  useEffect(() => {
    if (!flare) return;
    const timer = setTimeout(() => setFlare(false), 1650);
    return () => clearTimeout(timer);
  }, [flare]);

  useEffect(() => {
    if (!opening && choice === 'browse' && !flare) return;
    function cancel(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open], [data-character-whisper]')) return;
      setOpening(false);
      setChoice('browse');
      setFlare(false);
    }
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [opening, choice, flare]);

  function select(i: number) {
    setIndex(i);
    setChoice('browse');
    setFailed(false);
    setFlare(false);
    setBidIndex(1);
    reading.current?.scrollTo(0, 0);
  }
  function next() {
    for (let d = 1; d < lots.length; d++) {
      const i = (index + d) % lots.length;
      if (!lots[i].receipt && !lots[i].closed) return select(i);
    }
    select((index + 1) % lots.length);
  }
  function act(kind: 'buy' | 'inspect' | 'haggle' | 'bid' | 'pressure') {
    const fields = kind === 'haggle' ? { round: lot.round } : kind === 'bid' ? { bid } : {};
    const ok = actGhost({ kind, session, index, ...fields });
    setFailed(!ok);
    if (!ok) return;
    setChoice('browse');
    if (kind === 'inspect' || kind === 'haggle') {
      inkSynth.play({ kind });
    } else {
      // An unseated bidder must not see the winner's ceremony.
      const result = ghostView(useWorldStore.getState(), Date.now()).lots[index]?.receipt;
      if (result) {
        setFlare(true);
        if (kind === 'bid' || kind === 'pressure') inkSynth.play({ kind: 'gavel' });
        else inkSynth.playChime(result.quality === 'legend' ? 5 : 3);
      }
    }
    reading.current?.scrollTo(0, 0);
  }

  const pressing = choice === 'pressure';
  const pending = pressing || choice === 'bid';
  const amount = pressing ? lot.pressurePrice : pending ? bid : lot.price;
  const short = Math.max(0, Math.ceil(amount - stones));
  const history = choice === 'memory';
  const veil = lot.receipt?.quality;
  const title = history ? '江湖旧事' : lot.receipt ? '拭尘显真' : lot.auction ? '压轴秘拍' : '灯下辨宝';
  return <section className="nm-scene" data-veil={veil} data-flare={flare || undefined} data-ceremony={opening || undefined}
    aria-label="夜渡鬼市">
    <NightRiver />
    {opening ? <Opening enter={introDone.current} /> : !view.opened ? <div className="nm-quiet">
      <p role="alert">未能记下今夜的船票，钱物未动。</p>
      <button type="button" className="nm-button" onClick={() => setFailed(!actGhost({ kind: 'open', session }))}>再试登舟</button>
    </div> : <>
      <header className="nm-heading">
        {view.grudges.length > 0 && <button type="button" data-night="memory" aria-pressed={history}
          onClick={() => setChoice(history ? 'browse' : 'memory')}>江湖旧事 · {view.grudges.length}</button>}
        <span>距收灯 {formatDuration((view.endsAt - now) / 1000)}</span>
      </header>
      <div className="nm-body">
        <div className="nm-illustration" aria-hidden="true">
          <div className="nm-orbit" key={index}>
            <span className="nm-bezel" />
            <NightArtifact form={lot.form} />
          </div>
          <span className="nm-calligraphy">{title}</span>
        </div>
        <div className="nm-shelf" aria-label="选灯下之物">
          {lots.map((l, i) => <button type="button" key={i} data-night-lot={i} aria-pressed={i === index} onClick={() => select(i)}>
            <NightArtifact form={l.form} />
            <span>{l.name}</span>
            <small>{l.receipt ? '已入囊' : l.closed ? '已撤席' : l.auction ? '秘拍' : l.round ? '已议价' : l.inspected ? '已鉴照' : `${l.price} 石`}</small>
          </button>)}
        </div>
        <div className="nm-reading" data-local-scroll ref={reading}>
          <div className="nm-page" key={index}>
            {failed && <p className="nm-warning" role="alert">未能落契，钱物未动，请重试。</p>}
            {history ? <>
              <p className="nm-label">旧事随身</p><h3>鬼市结怨</h3>
              <ul className="nm-memories" data-local-scroll>{view.grudges.map(g =>
                <li key={g.session}><strong>{g.foe} · {g.item}</strong><p>{g.text}</p></li>)}</ul>
              <button type="button" className="nm-button" onClick={() => setChoice('browse')}>回到灯下</button>
            </> : lot.receipt ? <Unveil lot={lot} receipt={lot.receipt} next={next} /> : <>
              <div className="nm-label">
                <span className="nm-seal">{numerals[index]}</span>
                {lot.auction ? '压轴秘拍' : lot.seller}
                {!lot.closed && <span className="nm-price">
                  {lot.auction && '底价 '}<CraftCueText kind="number">{lot.price} 石</CraftCueText>
                </span>}
              </div>
              <div className="nm-host">
                <h3>{lot.name}</h3>
                <Aside key={lot.inspected + ':' + lot.round + ':' + lot.closed} lot={lot} />
              </div>
              <div className="nm-flow" aria-live="polite">
                {lot.closed ? <>
                  <p className="nm-warning">{lot.auction ? '未拍得' : '摊主已撤席'} · 未扣灵石</p>
                  {lot.auction && <p className="nm-minor">{lot.rivals.map(r => r.name + ' ' + r.bid + ' 石').join(' · ')}</p>}
                  <button type="button" className="nm-button nm-main" data-night="next" onClick={next}>另看他物</button>
                </> : !lot.inspected ? <>
                  <p className="nm-verdict">真伪未明 · <CraftCueText kind="benefit">鉴照不耗神识</CraftCueText></p>
                  <button type="button" className="nm-button nm-main" data-night="inspect" onClick={() => act('inspect')}>神识鉴照</button>
                </> : pending ? <>
                  {pressing ? <>
                    <p className="nm-warning">
                      花 <CraftCueText kind="number">{lot.pressurePrice} 石</CraftCueText>
                      {' · '}<CraftCueText kind="risk">心魔 +{PRESSURE_DEMON} · 鬼市结怨</CraftCueText>
                    </p>
                  </> : <>
                    <p>只出一次价，<CraftCueText kind="benefit">拍得才付钱</CraftCueText>。</p>
                    <div className="nm-actions">{lot.bids.map((b, i) =>
                      <button type="button" key={b} className="nm-button" data-bid-index={i} aria-pressed={i === bidIndex}
                        onClick={() => setBidIndex(i)}>{b} 石</button>)}</div>
                  </>}
                  <div className="nm-actions">
                    <button type="button" className="nm-button" onClick={() => setChoice('browse')}>暂且收手</button>
                    <button type="button" className="nm-button nm-main" data-night="confirm" disabled={short > 0}
                      onClick={() => act(pressing ? 'pressure' : 'bid')}>{short ? '还缺 ' + short + ' 石' : pressing ? '执意截拍' : '落槌 · ' + bid + ' 石'}</button>
                  </div>
                </> : <>
                  <Clues lot={lot} />
                  {lot.auction ? <>
                    <div className="nm-actions">
                      <button type="button" className="nm-button" data-night="pressure" disabled={!view.canPressure}
                        onClick={() => setChoice('pressure')}>威压截拍</button>
                      <button type="button" className="nm-button nm-main" data-night="bid" onClick={() => setChoice('bid')}>秘拍出价</button>
                    </div>
                    <p className="nm-minor">{view.canPressure ? <CraftCueText kind="risk">截拍半价，招心魔、结旧怨</CraftCueText> : view.pressureReason}</p>
                  </> : <>
                    <div className="nm-actions">
                      <button type="button" className="nm-button" data-night="haggle" disabled={!lot.canHaggle}
                        onClick={() => act('haggle')}>{lot.round ? '再压一价' : '识破议价'}</button>
                      <button type="button" className="nm-button nm-main" data-night="buy" disabled={short > 0} onClick={() => act('buy')}>
                        {short ? '还缺 ' + short + ' 石' : '买断 · ' + lot.price + ' 石'}</button>
                    </div>
                    {lot.haggleReason && <p className="nm-minor">
                      <CraftCueText kind="risk">{lot.haggleReason}</CraftCueText>
                    </p>}
                  </>}
                  <button type="button" className="nm-other" data-night="next" onClick={next}>另看他物 ›</button>
                </>}
              </div>
            </>}
          </div>
        </div>
      </div>
      {flare && <button type="button" className="nm-skip" data-night="skip" onClick={() => setFlare(false)}>跳过演出 ›</button>}
    </>}
  </section>;
}

export default function NightMarket() {
  const state = useWorldStore();
  const now = Date.now();
  const view = ghostView(state, now);
  if (view.corrupt) return <section className="nm-scene" aria-label="夜渡鬼市">
    <NightRiver />
    <div className="nm-quiet" role="alert">旧簿残破，暂不交易。请在存档与设置中取回完好的旧卷。</div>
  </section>;
  // A new tide must dismiss old confirmations, not apply them to a new object.
  return <UnderTheLamp key={`${view.session}:${state.saveEpoch}`} view={view} stones={state.spiritStones} now={now} />;
}
