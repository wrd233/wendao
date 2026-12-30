export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs < 1000) {
    return sign + (abs < 10 && abs !== Math.floor(abs) ? abs.toFixed(1) : Math.floor(abs).toString());
  }
  if (abs < 1e4) {
    return sign + Math.floor(abs).toLocaleString('zh-CN');
  }
  if (abs < 1e8) {
    return sign + (abs / 1e4).toFixed(2) + '万';
  }
  if (abs < 1e12) {
    return sign + (abs / 1e8).toFixed(2) + '亿';
  }
  if (abs < 1e16) {
    return sign + (abs / 1e12).toFixed(2) + '兆';
  }
  return sign + abs.toExponential(2);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}时${m}分`;
  if (m > 0) return `${m}分${rem}秒`;
  return `${rem}秒`;
}
