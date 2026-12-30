import { useRef, useState } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { BAZAAR_PRODUCT_MAP } from '../../../data/bazaar';
import { HERB_MAP } from '../../../data/herbs';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { gatheringView, type GatheringMerchant, type GatheringOffer } from '../../../engine/gatheringEngine';
import { marketEndsAt } from '../../../engine/ghostMarketEngine';
import { actGathering } from '../../../store/marketActions';
import { useWorldStore } from '../../../store/worldStore';
import { formatDuration, formatNumber } from '../../../utils/format';
import { herbGlyph, InkGlyph, relicGlyph, type GlyphSpec } from '../../visuals/InkGlyph';
import { CharacterWhisper } from '../crafts/CharacterWhisper';
import { CraftCueText } from '../crafts/CraftCueText';
import { GatheringPortrait } from './GatheringPortrait';
import { NightRiver } from './NightArt';
import { productGlyph } from './marketProduct';
import './marketStage.css';

const settled = { trade: '已换宝', gift: '已赠急', private: '私藏已换' };
const favorGain = { trade: 1, gift: 2, private: 1 };
const herbs = new Map(Object.values(HERB_MAP).map(herb => [herb.name, herb]));
const prizes = new Map(Object.values(BAZAAR_PRODUCT_MAP).map(product => [product.name, product]));

// Glyphs only: prices, grants and the displayed quote all come from gatheringView.
function paymentGlyph(offer: GatheringOffer): GlyphSpec {
  const item = herbs.get(offer.give.replace(/^千年/, ''));
  if (item) return herbGlyph(item);
  if (offer.id.startsWith('relic:')) return relicGlyph(RELIC_MAP[offer.id.slice(6)]);
  if (offer.unit === '株') return { kind: 'grass', tone: 'jade' };
  if (offer.id === 'pieces' || offer.id === 'essence' || offer.id === 'anchor') return { kind: 'sigil', tone: 'gold' };
  return { kind: 'bottle', tone: 'frost' };
}

function Exchange({ offer }: { offer: GatheringOffer }) {
  const gift = offer.kind === 'gift';
  const [name, quantity] = offer.reward.split(' ×');
  const prize = prizes.get(name.split(' · ')[0]);
  const glyph: GlyphSpec = gift ? { kind: 'charm', tone: 'red' } : prize ? productGlyph(prize)
    : name.includes('火') ? { kind: 'hearth', tone: 'violet' } : { kind: 'sigil', tone: 'violet' };
  return <div className="nm-terms">
    <div>
      <small>{gift ? '我赠' : '我出'}</small>
      <InkGlyph {...paymentGlyph(offer)} />
      <strong>{offer.give} <CraftCueText kind="number">×{offer.need}</CraftCueText></strong>
    </div>
    <span aria-hidden="true">→</span>
    <div>
      <small>{gift ? '不取回礼' : '换得'}</small>
      <InkGlyph {...glyph} />
      <strong><CraftCueText kind="benefit">{gift ? '青眼' : name}</CraftCueText>{' '}
        <CraftCueText kind="number">{gift ? '+' + favorGain.gift : '×' + (quantity ?? '1')}</CraftCueText></strong>
    </div>
  </div>;
}

function offerLabel(o: GatheringOffer) {
  if (o.receipt) return settled[o.kind];
  if (o.kind === 'gift') return '赠急';
  if (o.kind === 'private') return '私藏';
  if (!o.id.startsWith('aged:')) return o.give;
  // Distinguish same-name crops. No other plot can silently be substituted.
  const [, row, column] = o.id.split(':');
  return o.give + ' · ' + (Number(row) + 1) + '行' + (Number(column) + 1) + '列';
}

function TeaTable({ merchant, session }: { merchant: GatheringMerchant; session: number }) {
  const { id, name, invitation, favor, offers } = merchant;
  const [selected, setSelected] = useState(offers[0].id);
  const [confirm, setConfirm] = useState('');
  const [failed, setFailed] = useState(false);
  const reading = useRef<HTMLDivElement>(null);
  const offer = offers.find(o => o.id === selected);
  const asking = confirm === selected;
  const gift = offer?.kind === 'gift';
  const precious = gift || offer?.id.startsWith('aged:') || offer?.id.startsWith('relic:');
  const chooseOne = offers.filter(o => o.kind === 'trade').length > 1;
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
      <header className="nm-host">
        <h3>{name}</h3>
        <span className="nm-seal" data-gathering="favor">青眼 {favor}</span>
        {offer && !offer.receipt && (
          <CharacterWhisper key={offer.id} name={offer.give} label="细看交换条件" triggerClassName="nm-reading-note"
            text={<>
              现有 <CraftCueText kind="number">{formatNumber(offer.owned)}{offer.unit}</CraftCueText>
              {' · '}青眼 <CraftCueText kind="benefit">+{favorGain[offer.kind]}</CraftCueText>{'\n'}
              {offer.note}{'\n'}
              {chooseOne && '每席择一换宝，赠急另计。'}{privateTaken ? '私藏已入囊' : invitation}
            </>}>细看</CharacterWhisper>
        )}
      </header>
      <div className="nm-trade" aria-live="polite">
        {failed && <p className="nm-warning" role="alert">未能落契，钱物未动，请重试。</p>}
        {!offer ? <p className="nm-warning">原物已不在，请另择一签。</p>
          : offer.receipt ? <p data-gathering="receipt" className="nm-reward" role="status">{offer.receipt}</p> : <>
          <div className="nm-swap">
            <Exchange offer={offer} />
            {!asking && <button type="button" className="nm-swap-seal" data-gathering="trade"
              aria-label={(gift ? '赠急' : offer.kind === 'private' ? '换取私藏' : '换宝') + '，' + offer.give + ' ×' + offer.need + '，' + offer.reward}
              disabled={!!offer.disabled} onClick={trade}>{gift ? '赠' : '换'}</button>}
          </div>
          {offer.disabled && <p className="nm-warning"><CraftCueText kind="risk">{offer.disabled}</CraftCueText></p>}
          {asking && <>
            <p className="nm-warning"><CraftCueText kind="risk">{gift ? '赠出后不取回礼。' : offer.note}</CraftCueText></p>
            <div className="nm-actions">
              <button type="button" className="nm-button" onClick={() => setConfirm('')}>暂且留着</button>
              <button type="button" className="nm-button nm-main" data-gathering="confirm" disabled={!!offer.disabled}
                onClick={trade}>{gift ? '确认赠出' : '确认换宝'}</button>
            </div>
          </>}
        </>}
      </div>
      <div className="nm-offers" role="group" aria-label="另择一签" data-local-scroll>
        {offers.map(o => <button type="button" key={o.id} data-offer={o.id} aria-pressed={o.id === selected}
          onClick={() => choose(o)}>{offerLabel(o)}</button>)}
      </div>
    </div>
  </div>;
}

function Guest({ merchant }: { merchant: GatheringMerchant }) {
  // A completed exchange changes just the next line, never the open/closed state
  // of a transaction. No dialogue text is mounted until the portrait is tapped.
  const thanks = merchant.offers.find(offer => offer.receipt)?.note;
  return <CharacterWhisper anchor="portrait" name={merchant.name + ' · ' + merchant.title} text={thanks ?? merchant.line}
    label={merchant.name + '的闲话'} className="nm-guest" triggerClassName="nm-listen">
    <GatheringPortrait host={merchant.id} />
    <span className="nm-teacup" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 14h26Q25 25 20 25h-8Q7 25 3 14Zm6 13h14M5 18q11 3 22 0M11 11c5-4-5-4 2-9m4 9c5-4-5-4 2-9m3 9q3-3 0-5" />
      </svg>
      闲话
    </span>
  </CharacterWhisper>;
}

export default function Gathering() {
  const state = useWorldStore();
  const now = Date.now();
  const { session, embers, merchants } = gatheringView(state, now);
  const [index, setIndex] = useState(0);
  const merchant = merchants[index];
  const seat = `${session}:${merchant.id}:${state.saveEpoch}`;
  return <section className="nm-scene nm-tea" aria-label="雅集换宝">
    <NightRiver />
    <header className="nm-heading">
      {merchant.id === 'taoist' && <span>{state.spiritFires.includes('nether') ? '幽冥毒火已成' : `幽冥毒火残片 ${embers}/3`}</span>}
      <span>距散席 {formatDuration((marketEndsAt(session) - now) / 1000)}</span>
    </header>
    <div className="nm-body">
      <div className="nm-illustration">
        <Guest key={seat} merchant={merchant} />
      </div>
      <div className="nm-shelf" role="group" aria-label="赴谁的茶席">
        {merchants.map((guest, i) => <button type="button" key={guest.id} data-merchant={i}
          aria-pressed={i === index} onClick={() => setIndex(i)}>{guest.name}</button>)}
      </div>
      <TeaTable key={seat} merchant={merchant} session={session} />
    </div>
  </section>;
}
