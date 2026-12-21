import { HERB_MAP } from '../../data/herbs';
import { listOriginals23, beginOriginalTrial23 } from '../../store/natalCraft';
import { useWorldStore } from '../../store/worldStore';
import { nextFloor } from '../panels/tower/approach';
import { towerWorldLimit } from '../../engine/combat/runRules';

export type Piece = ReturnType<typeof listOriginals23>['items'][number];
export type Match = Extract<ReturnType<typeof beginOriginalTrial23>, { ok: true }>;
export function scenario(floor?: number) {
  const s = useWorldStore.getState(),
    { form, stance, auto } = s.towerInk;
  return {
    floor: floor ?? nextFloor(s.bestTowerWave, towerWorldLimit(s.ascensionCount > 0, s.immortalRank)),
    plan: { form, stance, auto },
  };
}
export const nameOf = (o: Pick<Piece,"name"|"species"|"fullName">) => o.name || (o.species === 'relic_wooden_sword' ? '青竹剑' : o.fullName);
export const mark = (o: Pick<Piece,"id">) =>
  o.id.startsWith('old:')
    ? '旧藏'
    : o.id.startsWith('gift:')
      ? '赠印 ' + o.id.slice(-4)
      : o.id.replace(/^r(\d+)$/, '第 $1 印');
export function source(o: Piece) {
  const [key, where, n] = o.source.split(':');
  return (
    (
      {
        tower: /^\d+$/.test(where) ? '锁妖塔第 '+where+' 层' : '锁妖塔 · 层数未知',
        smith: n && /^\d+$/.test(n) ? '炉铸 · 第 ' + n + ' 炉' : '炉铸',
        arena: '擂台',
        sweep: '扫荡',
        'pupil-gift': '师徒相赠',
      } as Record<string, string>
    )[key] ?? ''
  );
}
export const stateOf = (o: Piece) =>
  o.owner !== 'self'
    ? '已赠'
    : o.phase === 'absent'
      ? '已离身'
      : o.holder !== 'self'
        ? '借出'
        : o.phase === 'replica'
          ? '复刻'
          : o.phase === 'projection'
            ? '投影'
            : '真品';
export const herbs = (entries: readonly (readonly [string, number])[]) =>
  entries.map(([k, v]) => (HERB_MAP[k]?.name ?? '灵材') + ' ' + Math.abs(v)).join(' · ');
const reasons: Record<string, string> = {
  requote: '器物或材料有变，请核对后再确认。',
  expired: '这份报价已过期，请重新查看。',
  closed: '这次确认已作废，请重新查看。',
  'save-changed': '已更换存档，请重新选择原物。',
  'sealed-or-missing': '此痕已封存。',
  'realm-or-unproven-use': '境界达到筑基，并携此物实战后可立契。',
  'materials-or-form': '恢复原形后，需灵石 2、器魄 1。',
  'sealed-or-installed': '已过反悔时机，或这道雷意已入器。',
  'different-form': '请先恢复原形。',
  'protected-original': '只可化去多余的素炉白坯。先检查是否佩戴、题名、培养或托付过。',
  'protected-donor': '仅可化去未养过的素炉同名白身。先卸下，检查锁、题名与传承。',
  unworn: '先佩上这件原物。',
  unbound: '先与此物立契。',
  unused: '先佩它入塔一战。',
  materials: '材料不足。入塔寻灵草，在行囊分解闲置法宝可取器魄。',
  material: '灵草不足，可去洞府种植。',
  unchanged: '与当前相同，无需花费。',
  'write-not-committed': '写盘未确认，请检查存档。',
  'save-not-ready': '存档尚未就绪。',
  'no-room': '承载已满，少分一枝或缩短蓄力。',
  'no-flex': '此器无法如此分枝或沿途放出。',
  unlearned: '尚未习得牵引。',
  'no-storm': '未取雷意。可选不引雷。',
  'battle-active': '正在出战，战后再改。',
  'pending-choice': '请先完成眼前的抉择。',
  'recipient-or-reservation': '弟子暂不能接收，请检查锁、契约及传承。',
  'slot-or-trial': '此位未开，或受试炼限制。',
  'not-held-body': '只有在手真品可以操作。',
  'grade-not-ready': '筑基并带它出战，再看养成花费中的升品条件。',
  'forge-not-ready': '请再积累器灵修为并提升境界。',
  'ritual-unavailable': '当前无法开炉，请核对境界、材料和铭文条件。',
  'invalid-name': '题名限一至二十字，不含尖括号。',
  'floor-locked': '此层尚未开放。',
  'different-opponent-or-supplies': '敌阵或补给有变，请重新试战。',
  'bag-limit': '传承行囊已满。',
  'epoch-eligibility': '此物暂不能传入下一纪元。',
  'pending-operation': '请先处理待定的洗练或赠礼。',
};
export const explain = (r: string) =>
  reasons[r] ?? (r.endsWith('-cap') ? '已到上限。' : '条件有变，请重新查看。');
