import { useEffect, useState, type CSSProperties } from 'react';
import { STAR_GUARDIAN_MAP, type GuardianId } from '../../../data/starGuardians';
import { guardianPortraitAsset } from '../../../data/towerEcology';

// The optional art pack is URL-only. No eager image fetch or speculative missing URL.
const plates = import.meta.glob<string>('/src/assets/v16/guardian-arrivals/*.webp', {
  eager: true, import: 'default', query: '?url',
});

// The two eye coordinates describe the existing square and the new standing portrait.
export const arrivals: Record<GuardianId, {line: string; use: string; eye: number; standing: number}> = {
  long_gong: {line:'风从北边来。往我身后挪半步。', use:'顶在前排，替你截住来弹。', eye:21, standing:25},
  feng_jiuge: {line:'隔了三座山，还有人接得上我的调。', use:'起歌催动攻速，帮同伴攒怒。', eye:22, standing:24},
  chen_yi: {line:'借一捧土吧，明春还你一树荫。', use:'种下神树，留在树下回气血。', eye:18, standing:24},
  bo_qing: {line:'鞘给你。剑，等我回来再收。', use:'重甲拦路时，用剑破盾。', eye:23, standing:26},
  bai_ningbing: {line:'听，整条河都冻住了。敢走么？', use:'冻住逼近的妖群与来弹。', eye:28, standing:26},
  zi_shan: {line:'别回头，影子比他先到了一步。', use:'看破敌人蓄招，出手打断。', eye:14, standing:23},
  wu_yong: {line:'袖子扎紧，今夜的风归我使。', use:'卷起青风，扫开成群的妖怪。', eye:18, standing:25},
  lu_weiyin: {line:'歇歇脚吧，石头我来垒。', use:'立起石壁，躲到壁后避开来弹。', eye:34, standing:27},
  hei_loulan: {line:'谁叫你让路了？咱俩并肩走。', use:'冲进前排，一拳震退近敌。', eye:15, standing:23},
  dongfang_changfan: {line:'掌心摊开，接好这颗走失的星。', use:'拾起他留下的星念，补怒气和护盾。', eye:22, standing:25},
  qihai_laozu: {line:'你看这潮水，去得，便回得。', use:'以气浪把来弹送回去。', eye:16, standing:24},
  chu_du: {line:'痛快！这么险的山道才好赶牛。', use:'守住前线，驱牛群撞开围敌。', eye:19, standing:25},
  xing_su: {line:'棋盘上空了一夜，等你这一手。', use:'布星棋牵引群敌，聚而攻之。', eye:20, standing:26},
  hong_lian: {line:'这朵莲开过一回。你还认得么？', use:'拖慢来弹，给你留出闪身的时间。', eye:16, standing:23},
  you_hun: {line:'方才唤我的，竟是个活人。', use:'张开魂渊，吸入妖群与飞弹。', eye:24, standing:25},
};

const plate = (id: GuardianId) => plates['/src/assets/v16/guardian-arrivals/' + id + '.webp'];
export function ArrivalFigure({ id, next }: { id: GuardianId; next?: GuardianId }) {
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const cfg = STAR_GUARDIAN_MAP[id];
  const cutout = step === 0 && plate(id);
  const image = cutout || guardianPortraitAsset(id, false);
  const eye = cutout ? arrivals[id].standing : arrivals[id].eye;
  useEffect(() => {
    if (!next || !ready) return;
    const preview = new Image();
    preview.src = plate(next) || guardianPortraitAsset(next, false);
  }, [ready, next]);
  const failed = () => {
    setReady(false);
    setStep(cutout ? 1 : 2);
  };
  return (
    <div className="wd-arrival-figure" data-art={step === 2 ? 'seal' : cutout ? 'standing' : 'portrait'}
      data-ready={ready || step === 2} style={{'--eye': eye + '%'} as CSSProperties}>
      {step === 2 ? <span className="wd-arrival-sigil">{cfg.sigil} · {cfg.name}</span> : (
        <img key={image} src={image} alt={cfg.name} draggable={false} onError={failed}
          onLoad={event => {
            const img = event.currentTarget;
            if (!img.decode) { setReady(true); return; }
            void img.decode().then(() => { if (img.isConnected) setReady(true); },
              () => { if (img.isConnected) failed(); });
          }} />
      )}
    </div>
  );
}

export function MoonPool() {
  return <div className="wd-moon-pool" aria-hidden="true">
    <span className="wd-moon" />
    <span className="wd-night-cloud" />
    <span className="wd-water" />
    <span className="wd-falling-star" />
    <span className="wd-ripple" />
  </div>;
}
