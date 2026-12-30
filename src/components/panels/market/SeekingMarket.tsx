import { Sparkles, Star } from 'lucide-react';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';

export default function SeekingMarket() {
  const tokens = useWorldStore((s) => s.immortalSeekTokens);
  const { navigateTo } = useSceneUi();
  return (
    <div className="hall-seek" data-local-scroll>
      <section className="gacha-altar" aria-label="请星已迁入星道">
        <header className="hall-stall">
          <div>
            <h3>抽卡已迁入「星道 · 请星台」</h3>
            <p>法宝与功法现已回归锁妖塔、炼器、门派与坊市；所有请星令（原寻仙令）均可在星道请下《蛊真人》大能护道人。</p>
          </div>
          <span className="ink-tag ink-tag-gold num-tabular">
            <Sparkles size={13} aria-hidden />当前持有请星令 {formatNumber(tokens)}
          </span>
        </header>
        <div className="gacha-draw-actions">
          <button type="button" className="ink-primary gacha-draw-btn" onClick={() => navigateTo('talents')}>
            <Star size={16} aria-hidden />
            <span className="gacha-btn-text">
              <strong>前往星道 · 请星台</strong>
              <small>请下 15 位护道大能，开启五转到九转质变养成</small>
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
