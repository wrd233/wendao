import { memo, useId } from 'react';

/** 山是脊，冷月落泥丸，暖灯向下照入气海。 */
export const InnerLandscape = memo(function InnerLandscape() {
  const id = useId();
  const ref = (key: string) => 'url(#' + id + key + ')';
  return <svg className="inner-ridges" aria-hidden="true" viewBox="0 0 500 500" fill="none">
    <defs>
      <radialGradient id={id + 'mist'}>
        <stop stopColor="#dafff0" stopOpacity=".82" /><stop offset=".25" stopColor="#adf3dc" stopOpacity=".53" />
        <stop offset="1" stopColor="#58bdc1" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={id + 'light'}>
        <stop stopColor="#ffef9d" /><stop offset=".35" stopColor="#f7a64c" stopOpacity=".6" />
        <stop offset="1" stopColor="#c06c1c" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={id + 'peak'} x2="0" y2="1">
        <stop stopColor="#325651" /><stop offset=".47" stopColor="#082326" /><stop offset="1" stopColor="#001918" stopOpacity="0" />
      </linearGradient>
    </defs>
    <circle cx="250" cy="94" r="82" fill={ref('mist')} />
    <g stroke="#efd794" strokeWidth=".85">
      <circle cx="250" cy="94" r="73" strokeOpacity=".46" strokeDasharray="29 6 2 3 2 11" />
      <circle cx="250" cy="94" r="80" strokeOpacity=".5" strokeDasharray="1 5" />
      <circle cx="250" cy="94" r="67" strokeOpacity=".48" strokeDasharray="152 69" />
      <circle cx="250" cy="94" r="12" fill="#cefaec" fillOpacity=".94" />
    </g>
    <path fill={ref('peak')} stroke="#a8d1b9" strokeOpacity=".44" strokeWidth=".7" d="M156 319l31-43 9-25 12 4 6-33 11-22 5 8 8-28 2-26 10-28 13 44 6-3 8 42 13-17 12 42 9 2 11 39 20 27-31 42H184Z"/>
    <g stroke="#98cdba" strokeWidth=".85" opacity=".74">
      <path d="M250 126l-3 33-12 43 7 4-20 29-2 20-32 27m68-142-1 24 11 31-5 16 18 13 2 19 7 5 15 33M224 203l-5 35-15 21-16 36m99-91 1 21 10 16 2 14 31 51"/>
      <path d="M161 211q32 3 72-7l-53 10 30 1-51 10m184-5-28 4-23 1 41 4-27 3 54 7M138 306l91-11-44 10 57-4m26-14 43-2 40 5-34 2 39 4" />
      <path stroke="#ffe6a5" strokeWidth="2" d="M246 190q19 25-3 54-14 15 7 32t6 35q-16 18-8 57" />
    </g>
    <circle cx="250" cy="370" r="104" fill={ref('light')} />
    <g stroke="#f9d699" strokeWidth=".9" strokeOpacity=".72">
      <ellipse cx="250" cy="393" rx="110" ry="14" strokeDasharray="81 13 2 7" />
      <ellipse cx="250" cy="395" rx="134" ry="20" strokeDasharray="52 8 33 56" />
      <path d="M250 385Q182 390 155 348Q223 336 250 385Q277 336 345 348Q318 390 250 385ZM250 374Q193 359 204 315Q235 317 250 374Q265 317 296 315Q307 359 250 374Z" fill="#ebae4c" fillOpacity=".18" />
    </g>
  </svg>;
});
