import { describe, expect, it } from 'vitest';
import reed from '../../../docs/development/V8-04/samples/reed-letter.json';
import inkstone from '../../../docs/development/V8-05A/support/inkstone.json';
import oath from '../../../docs/development/V8-05A/support/oath.json';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { livesOf } from './livesClock';
import { foldedPaper } from './tiandaoLegacy';
import { sceneBeats, splitTiandaoBeats } from './tiandaoBeats';
import { answerTiandao, installTiandao, pendingTiandao, previewTiandao } from './tiandaoProtocol';
import { checkTiandaoBeats, parseTiandao, type TiandaoBeat } from './tiandaoSchema';

const cue: TiandaoBeat = {
  speaker: '柳听潮', portrait: 'liu-tingchao', side: 'left', mood: 'lowered', text: '今夜不渡人。', pause: 460,
};
const duet: TiandaoBeat[] = [
  { text: '船挨了一下岸，又退开。' }, cue,
  { speaker: '斗笠客', portrait: 'ferryman-guest', side: 'right', mood: 'lamp', text: '那我等明天。', pause: 0 },
];
function manuscript(beats: unknown = duet, version = 2) {
  return JSON.stringify({ ...reed, version, scenes: [{ ...reed.scenes[0], beats }, reed.scenes[1]] });
}
function receive(raw: string) {
  const before = createInitialState(1000);
  const receipt = installTiandao(before, raw);
  expect(receipt.ok, receipt.message).toBe(true);
  const saved = serializeSave({ ...before, ...receipt.patch }, 1000);
  const read = parseSave(saved, 1000);
  expect(read).not.toBeNull();
  return read!;
}

describe('一札一幕 · 旧卷原句不改', () => {
  it('换行与句读分拍，保留引号、问叹号和省略号，不把数字拦腰切开', () => {
    const body = '船家打灯：「谁？！」\n\n「……」\n灯下，一双鞋。灯外，水涨了1.5尺。';
    expect(splitTiandaoBeats(body)).toEqual([
      { text: '船家打灯：「谁？！」' }, { text: '「……」' }, { text: '灯下，一双鞋。' }, { text: '灯外，水涨了1.5尺。' },
    ]);
    expect(splitTiandaoBeats(' \n ')).toEqual([]);
  });

  it('长行先就逗点换气，无标点也完整保留复合字与生僻字', () => {
    const first = '长夜里，问山门前提灯的白发老人，';
    const plain = '𠮷e\u0301'.repeat(58);
    const body = first + plain;
    const beats = splitTiandaoBeats(body);
    expect(beats[0].text).toBe(first);
    expect(beats.map(b => b.text).join('')).toBe(body);
    for (const { text } of beats) expect(text).not.toMatch(/^[\p{M}\p{Cs}]|\p{Cs}$/u);
    const stops = splitTiandaoBeats('…'.repeat(300));
    expect(stops.every(b => b.text.length <= 42)).toBe(true);
    expect(stops.map(b => b.text).join('')).toHaveLength(300);
  });

  it('从真实 v1 和无分镜 v2 生成同一组短句，不把拆出的文字写回旧卷', () => {
    for (const version of [1, 2]) {
      const story = { ...reed, version };
      const state = receive(JSON.stringify(story));
      const first = pendingTiandao(state)!;
      expect(first.beats.map(b => b.text)).toEqual([
        '东岸的渡口挪了三里。', '入夜，芦苇里还亮着一盏灯。',
        '我摇船过去，灯下没有人，只有一双湿透的草鞋。', '你说，今夜这盏灯还留不留？',
      ]);
      expect(first.beats.every(b => b.speaker === '渡娘' && !b.portrait)).toBe(true);
      expect(state.tiandao!.volumes[0].pack).toEqual(story);
      const next = answerTiandao(state, first.token, 'keep');
      expect(pendingTiandao({ ...state, ...next.patch })!.beats).toHaveLength(3);
    }
  });

  it('原封导入两份旧二版客卷，署名相似不认作旧人，过门槛的旧约仍要等', () => {
    const initial = receive(JSON.stringify(inkstone));
    const a = pendingTiandao(initial)!;
    expect(a.beats).toHaveLength(4);
    expect(a.beats.every(b => b.speaker === '陆小满' && !b.portrait)).toBe(true);
    const step = answerTiandao(initial, a.token, 'turn');
    const second = parseSave(serializeSave({ ...initial, ...step.patch }, 1000), 1000)!;
    expect(pendingTiandao(second)?.beats.map(b => b.text).join('')).toBe(inkstone.scenes[1].body.replaceAll('\n', ''));
    expect(second.tiandao!.volumes[0].pack).toEqual(inkstone);
    const gated = receive(JSON.stringify(oath));
    expect(pendingTiandao(gated)).toBeNull();
    expect(gated.tiandao!.volumes[0].pack).toEqual(oath);
  });

  it('无画稿只认完整署名；同名后世亲传由本人定相，不用来信人名猜', () => {
    const body = '灯呢？';
    expect(sceneBeats({ body, from: '柳听潮' })[0]).toMatchObject({ portrait: 'liu-tingchao', mood: 'lowered' });
    for (const from of ['问柳听潮', '渡口新客', '松下船工']) {
      expect(sceneBeats({ body, from })[0]).not.toHaveProperty('portrait');
    }
    const fresh = createInitialState(1000);
    const letter = pendingTiandao({ ...fresh, realmIndex: 6, lives: { ...livesOf(fresh), students: [{
      id: '1:asheng', life: 1, persona: 'asheng', name: '小满', admitted: 1,
      technique: 'tech_qingyun_sword', taught: 1,
    }] } }, '1:asheng')!;
    expect(letter.beats.length).toBeGreaterThan(1);
    expect(letter.beats.every(b => b.portrait === 'asheng' && b.speaker === '小满')).toBe(true);
  });
});

describe('逐拍分镜 · 只排戏，不越权', () => {
  it('同一幕可用手排、下一幕仍自动；书中只有答复改变来路，重投不得利', () => {
    const state = receive(manuscript());
    const before = serializeSave(state, 1000);
    const shown = pendingTiandao(state)!;
    expect(shown.beats).toEqual(duet);
    expect(shown.body).toBe(reed.scenes[0].body);
    shown.beats[0].text = '挪了字。';
    expect(pendingTiandao(state)?.beats).toEqual(duet);
    expect(serializeSave(state, 1000)).toBe(before);
    const next = { ...state, ...answerTiandao(state, shown.token, 'keep').patch };
    expect(pendingTiandao(next)?.beats[0].text).toBe('天快亮时，一个孩子凫水回来取鞋。');
    expect(answerTiandao(next, shown.token, 'keep').patch).toBeNull();
  });

  it('可在同一幕放入首尾边界值，人物由代号而非资源地址指定', () => {
    const beats = Array.from({ length: 12 }, (_, i) => ({ ...cue, pause: i ? 3000 : 0,
      speaker: '山'.repeat(10), text: '雪'.repeat(72) }));
    expect(parseTiandao(manuscript(beats)).scenes[0].beats).toEqual(beats);
    expect(() => checkTiandaoBeats([{ text: '半晌。', pause: 0 }, { speaker: '我', text: '还在。' }])).not.toThrow();
    expect(() => parseTiandao(manuscript(duet, 1))).toThrow('$.scenes[0].beats');
    expect(() => parseTiandao(manuscript().replace('"version":2', '"version":2.1'))).toThrow('$.version');
  });

  it('空幕、过长、嵌套、暗带重名或越界停顿都给出准确位置', () => {
    for (const beats of [[], null, '一行', Array(13).fill(cue), [{}], [null], [[cue]]]) {
      expect(() => parseTiandao(manuscript(beats))).toThrow('$.scenes[0].beats');
    }
    const text = manuscript();
    for (const raw of ['"pause":0,"p\\u0061use":1', '"pause":1e2', '"pause":1.0', '"pause":-0']) {
      expect(() => parseTiandao(text.replace('"pause":460', raw))).toThrow('$.scenes[0].beats[1].pause');
    }
  });

  it('文本、署名、立绘、位置、神态和附带权限共用同一道入卷检查', () => {
    const bad: Record<string, unknown[]> = {
      text: ['', ' ', '贴\n上', '山'.repeat(73), '<b>', '失\u202e真', '回 执', '状态机', '核 算', 'Ｃａｎｖａｓ', 'ｈｔｔｐｓ：／／假', '文www.example.org'],
      speaker: ['霜'.repeat(11), 'ＡＰＩ', '帐本', false],
      portrait: [null, '../keeper', 'https://example.org', 'constructor', 'file:river', 'toString', 'keeper.webp', 'other'],
      side: ['above', null, false], mood: ['mist', 2, 'script'], pause: [-1, 0.5, 3001, '1', false, null],
      effects: [[]], next: ['pole'], markup: ['灯'], src: ['old.webp'],
    };
    const s = createInitialState(1000);
    for (const [field, values] of Object.entries(bad)) for (const value of values) {
      const raw = manuscript([{ ...cue, [field]: value }]);
      expect(() => parseTiandao(raw)).toThrow('$.scenes[0].beats[0].' + field);
      expect(previewTiandao(s, raw).ok).toBe(false);
      expect(installTiandao(s, raw).patch).toBeNull();
    }
    for (const [key, invalid] of [
      ['speaker', { portrait: 'keeper' }], ['side', { side: 'left' }], ['mood', { mood: 'lamp' }],
    ] as const) expect(() => checkTiandaoBeats([{ text: '晚了。', ...invalid }])).toThrow('$.beats[0].' + key);
  });

  it('篡改过的立绘即使重算旧卷校验值，也不能亮出正文或代选', () => {
    const state = receive(manuscript());
    const { token } = pendingTiandao(state)!;
    const volume = state.tiandao!.volumes[0];
    Object.assign(volume.pack.scenes[0].beats![1], { portrait: '../here' });
    volume.seal = foldedPaper(volume);
    expect(pendingTiandao(state)).toBeNull();
    expect(answerTiandao(state, token, 'keep').patch).toBeNull();
  });
});
