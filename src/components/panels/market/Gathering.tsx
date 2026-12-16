import { useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { gatheringView, type GatheringMerchant, type GatheringOffer } from '../../../engine/gatheringEngine';
import { marketEndsAt } from '../../../engine/ghostMarketEngine';
import { actGathering } from '../../../store/marketActions';
import { useWorldStore } from '../../../store/worldStore';
import { formatDuration, formatNumber } from '../../../utils/format';
import { GatheringPortrait } from './GatheringPortrait';
import { NightRiver } from './NightArt';
import './marketStage.css';

const lane = { trade: '换', gift: '赠', private: '藏' };
const settled = { trade: '已换宝', gift: '已赠急', private: '私藏已换' };
const favorGain = { trade: 1, gift: 2, private: 1 };

function TeaTable({ merchant, session }: { merchant: GatheringMerchant; session: number }) {
  const { id, name, title, line, invitation, favor, offers } = merchant;
  const [selected, setSelected] = useState(offers[0].id);
  const [confirm, setConfirm] = useState('');
  const [failed, setFailed] = useState(false);
  const reading = useRef<HTMLDivElement>(null);
  const offer = offers.find(o => o.id === selected);
  const asking = confirm === selected;
  const gift = offer?.kind === 'gift';
  const precious = gift || offer?.id.startsWith('aged:') || offer?.id.startsWith('relic:');
  const chooseOne = offers.filter(o => o.kind === 'trade').length > 1;
  const thanks = offers.find(o => o.receipt)?.note;
  const privateTaken = offers.some(o => o.kind === 'private' && o.receipt);

  function choose(choice: GatheringOffer) {
    if (choice.id !== selected) inkSynth.play({ kind: 'inspect' });
    setSelected(choice.id);
    setConfirm('');
    setFailed(false);
  }
  function trade() {
    if (!offer || offer.disabled) return;
    if (precious && !asking) return setConfirm(offer.id);
    if (!actGathering({ session, merchantId: id, offerId: offer.id })) {
      setConfirm('');
      setFailed(true);
      return;
    }
    setFailed(false);
    setConfirm('');
    setSelected('done:' + offer.kind);
    inkSynth.play({ kind: gift ? 'seal' : 'haggle' });
    reading.current?.scrollTo(0, 0);
  }

  return <div className="nm-reading" data-local-scroll ref={reading}>
    <div className="nm-page">
      <div className="nm-label">
        <span className="nm-seal">客</span>{title}
        <span className="nm-price" data-gathering="favor">青眼 {favor}</span>
      </div>
      <h3>{name}</h3>
      <p className="nm-speech">{thanks ?? line}</p>
      <div className="nm-offers" aria-label="选择一件心愿" data-local-scroll>
        {offers.map((o) => <button type="button" key={o.id} data-offer={o.id} aria-pressed={o.id === selected}
          aria-label={o.id.startsWith('aged:') ? `换 ${o.give}，${o.note}` : undefined}
          onClick={() => choose(o)}>
          {o.receipt ? settled[o.kind] : <><b>{lane[o.kind]}</b>{o.give}</>}
        </button>)}
      </div>
      <div className="nm-trade" aria-live="polite">
        {failed && <p className="nm-warning" role="alert">未能落契，钱物未动，请重试。</p>}
        {!offer ? <p className="nm-warning">方才所选已不在，请另选一件。</p>
          : offer.receipt ? <div data-gathering="receipt" role="status">
          <p className="nm-reward">{offer.receipt}</p>
        </div> : <>
          <div className="nm-terms">
            <div><small>交出 · 现有 {formatNumber(offer.owned)}{offer.unit}</small><strong>
              {offer.give} {offer.need > 0 && `×${offer.need}`}</strong></div>
            <span aria-hidden="true">{gift ? '赠' : '⇄'}</span>
            <div><small>{gift ? '谢礼' : '换得'}</small><strong>{offer.reward}</strong></div>
          </div>
          <p className="nm-note">{offer.note}</p>
          <div className="nm-actions">
            {asking && <button type="button" className="nm-button" onClick={() => setConfirm('')}>暂且留着</button>}
            <button type="button" className="nm-button nm-main" data-gathering={asking ? 'confirm' : 'trade'}
              disabled={!!offer.disabled} onClick={trade}>
              {offer.disabled ?? (asking ? (gift ? '确认赠出' : '确认换宝')
                : `${gift ? '赠急' : offer.kind === 'private' ? '换取私藏' : '以物易物'} · 青眼 +${favorGain[offer.kind]}`)}
            </button>
          </div>
        </>}
        <p className="nm-minor">{chooseOne && '每席择一换宝，赠急另计。'}{privateTaken ? '私藏已入囊' : invitation}</p>
      </div>
    </div>
  </div>;
}

export default function Gathering() {
  const state = useWorldStore();
  const now = Date.now();
  const { session, embers, merchants } = gatheringView(state, now);
  const [index, setIndex] = useState(0);
  const merchant = merchants[index];
  return <section className="nm-scene nm-tea" aria-label="雅集换宝">
    <NightRiver />
    <header className="nm-heading">
      {merchant.id === 'taoist' && <span>{state.spiritFires.includes('nether') ? '幽冥毒火已成' : `幽冥毒火残片 ${embers}/3`}</span>}
      <span>距散席 {formatDuration((marketEndsAt(session) - now) / 1000)}</span>
    </header>
    <div className="nm-body">
      <div className="nm-illustration">
        <GatheringPortrait key={merchant.id} host={merchant.id} />
        <span className="nm-calligraphy" aria-hidden="true">一盏相逢</span>
      </div>
      <div className="nm-shelf" aria-label="赴谁的茶席">
        {merchants.map((guest, i) => <button type="button" key={guest.id} data-merchant={i}
          aria-pressed={i === index} onClick={() => setIndex(i)}>
          <span>{guest.name}</span><small>{guest.title}</small>
        </button>)}
      </div>
      <TeaTable key={`${session}:${merchant.id}:${state.saveEpoch}`} merchant={merchant} session={session} />
    </div>
  </section>;
}
