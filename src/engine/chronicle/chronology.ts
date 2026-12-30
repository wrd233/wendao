const numbers = '零一二三四五六七八九';
export function numeral(n: number): string {
  if (n < 10) return numbers[n];
  if (n >= 10000) return String(n).replace(/\d/g, d => '〇一二三四五六七八九'[+d]);
  const p = n >= 1000 ? 3 : n >= 100 ? 2 : 1;
  const unit = 10 ** p, rest = n % unit;
  const head = n < 20 ? '' : numbers[Math.floor(n / unit)];
  const tail = !rest ? '' : (rest < unit / 10 ? '零' : '') + (rest >= 10 && rest < 20 ? '一' : '') + numeral(rest);
  return head + ' 十百千'[p] + tail;
}
export const lifeLabel = (n: number) => '第' + numeral(n) + '世';
export const yearLabel = (n: number) => n === 1 ? '元年' : numeral(n) + '年';
