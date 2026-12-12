import type { SchoolId } from '../../data/schools';
import type { GlyphSpec } from './InkGlyph';

interface SchoolTheme {
  short: string;
  sealChar: string;
  epithet: string;
  pigment: string;
  glow: string;
  bgTint: string;
  glyph: GlyphSpec;
}

export const SCHOOL_THEME: Record<SchoolId, SchoolTheme> = {
  qingyun: {
    short: '青云', sealChar: '剑', epithet: '青锋问道',
    pigment: '#7cd8ec', glow: '#5ac6e355', bgTint: '#163440b8',
    glyph: { kind: 'sword', tone: 'frost' },
  },
  baicao: {
    short: '百草', sealChar: '药', epithet: '百草通灵',
    pigment: '#73d9a3', glow: '#53c88b55', bgTint: '#16382cb8',
    glyph: { kind: 'lotus', tone: 'jade' },
  },
  xuantian: {
    short: '玄天', sealChar: '阵', epithet: '周天星阵',
    pigment: '#f3cb72', glow: '#e4b34f55', bgTint: '#3a2d16b8',
    glyph: { kind: 'disc', tone: 'gold' },
  },
  wanbao: {
    short: '天机', sealChar: '宝', epithet: '天机筹算',
    pigment: '#c797f7', glow: '#b07aeb55', bgTint: '#2d1c42b8',
    glyph: { kind: 'basin', tone: 'violet' },
  },
  jingang: { short: '金刚', sealChar: '金', epithet: '不动如岳', pigment: '#e5b95c', glow: '#e5b95c55', bgTint: '#0d1118b8', glyph: { kind: 'stele', tone: 'gold' } },
  taixu: { short: '太虚', sealChar: '雷', epithet: '万雷朝阙', pigment: '#a855f7', glow: '#a855f755', bgTint: '#0d1118b8', glyph: { kind: 'sigil', tone: 'violet' } },
  xingqiong: { short: '星穹', sealChar: '星', epithet: '诸天垂象', pigment: '#4fd1c5', glow: '#4fd1c555', bgTint: '#0d1118b8', glyph: { kind: 'cosmos', tone: 'jade' } },
  jiuyou: {
    short: '九幽', sealChar: '煞', epithet: '以煞养道',
    pigment: '#f08270', glow: '#df614e55', bgTint: '#3f1b1ab8',
    glyph: { kind: 'banner', tone: 'red' },
  },
};
