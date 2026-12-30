// Load this module from a lazy consumer. A catalog artKey is an identity, not a file path.
// ?no-inline is important: even the 16px stock signs must not become Base64 in an entry.
const portraits = import.meta.glob<string>('../assets/v8-21b-items/portraits/*.svg', {
  query: '?url&no-inline', import: 'default',
});
const marks = import.meta.glob<string>('../assets/v8-21b-items/marks/*.svg', {
  query: '?url&no-inline', import: 'default',
});
const categoryNames = new Set(['herb', 'pill', 'technique', 'seed', 'blueprint', 'codex']);
export type ItemArtFamily = 'relic-portrait' | 'resource-mark' | 'category-mark';
type Plate = { family: ItemArtFamily; loadUrl: () => Promise<string> };
const plates = new Map<string, Plate>();
for (const [path, loadUrl] of Object.entries(portraits)) {
  const stem = path.slice(path.lastIndexOf('/') + 1, -4);
  plates.set('relic:' + stem, {family: 'relic-portrait', loadUrl});
}
for (const [path, loadUrl] of Object.entries(marks)) {
  const stem = path.slice(path.lastIndexOf('/') + 1, -4);
  const category = categoryNames.has(stem);
  plates.set((category ? 'category:' : 'resource:') + stem,
    {family: category ? 'category-mark' : 'resource-mark', loadUrl});
}

export interface ItemArtInfo {
  readonly artKey: string;
  readonly family: ItemArtFamily;
  readonly displayPx: number;
  /** Size-specific contract; compact portraits are not a substitute for a disambiguating name. */
  readonly reading: 'individual' | 'compact-portrait' | 'resource' | 'category';
}

/** Pure ID lookup. Wrong namespace, unavailable item, or invalid size has no substitute. */
export function getItemArtInfo(artKey: string | null, displayPx: number): ItemArtInfo | null {
  if (artKey === null || !Number.isFinite(displayPx) || displayPx <= 0) return null;
  const plate = plates.get(artKey);
  if (!plate) return null;
  return {artKey, displayPx, family: plate.family, reading: plate.family === 'category-mark' ? 'category' :
    plate.family === 'resource-mark' ? 'resource' : displayPx < 48 ? 'compact-portrait' : 'individual'};
}

/** Lazy URL module only. The caller may request/decode that one image; no catalog preload. */
export async function loadItemArt(artKey: string | null, displayPx: number):
Promise<(ItemArtInfo & { readonly url: string }) | null> {
  const info = getItemArtInfo(artKey, displayPx);
  if (!info) return null;
  const url = await plates.get(info.artKey)!.loadUrl();
  return {...info, url};
}
