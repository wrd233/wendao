import { memo, useId } from 'react';

/** One continuous wash behind both the selection scroll and the river of breath. */
export const TrialLandscape = memo(function TrialLandscape() {
  const key = useId();
  const id = (name: string) => key + name;
  const fill = (name: string) => 'url(#' + id(name) + ')';
  return <svg className="mtr-wash" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id={id('mist')} x2="0" y2="1">
        <stop stopColor="#102632" /><stop offset=".58" stopColor="#32645f" /><stop offset="1" stopColor="#0c2026" />
      </linearGradient>
      <linearGradient id={id('ridge')} x2=".23" y2=".84">
        <stop stopColor="#091f24" /><stop offset="1" stopColor="#204341" />
      </linearGradient>
      <radialGradient id={id('dawn')}>
        <stop stopColor="#b6cdae" stopOpacity=".58" /><stop offset="1" stopColor="#abcbb2" stopOpacity="0" />
      </radialGradient>
      <path id={id('pine')} d="M0 0c4-47-3-68-8-78L-25-80-47-77-39-81-59-80-47-86-31-87-39-91-28-94-23-91-8-93 1-77 0-99-20-108-35-106-29-110-43-110-30-115-17-113-22-118-11-119-2-115 6-115 5-136-9-137-27-134-17-140-34-140-22-146-7-149 4-159 21-153 14-151 33-147 29-144 39-143 17-141 10-137 7-126 16-130 35-129 47-122 22-124 26-120 10-121 3-110 5-89 17-101 31-108 46-106 58-99 43-101 53-96 27-99 8-89 5-79 9-49 9-28 12 0Z" />
    </defs>
    <rect width="1200" height="800" fill={fill('mist')} />
    <ellipse cx="370" cy="368" rx="460" ry="410" fill={fill('dawn')} />
    <path fill="#112f31" opacity=".57" d="M0 111 66 132 70 147 76 145 93 178 119 189 144 236 156 229 179 266 223 285 256 323 271 314 297 346 326 338 365 395 401 409 458 378 472 357 501 365 544 312 568 308 597 265 611 262 629 230 657 235 700 172 751 215 807 192 821 237 872 250 891 302 939 342 958 292 987 285 1022 178 1045 165 1074 113 1160 138 1200 89V565H0Z" />
    <path fill={fill('ridge')} d="M0 249 56 295 63 332 74 321 83 329 93 366 110 373 130 407 165 432 207 441 243 478 281 474 333 489 398 472 436 443 478 432 483 405 493 402 496 376 507 369 534 391 552 378 565 330 588 354 607 389 638 411 673 419 729 481 776 432 793 410 838 394 870 357 898 359 941 331 1021 198 1025 174 1044 207 1081 177 1141 240 1200 185V585H0Z" />
    <g fill="none" stroke="#8ca998" strokeWidth="1.3" opacity=".3">
      <path d="m561 347-22 67-53 35-50 18m140-113-27 64-30 19m-4-60-18 30-13 35m542-233-48 91-6 30-73 77m-778-14 66 54 40 12" />
      <path d="M130 450q110 21 246 5t283-11l-158 8 94 4-259 10 116 1-88 9m634-72-82 6 57 3-162 10" />
      <path d="M105 544q168-27 405-7t360 2l-294 7 39 2-288 2 54 4-250 8m245 30 80-7 227 9-188-2" />
    </g>
    <g fill="#08191d">
      <path d="M0 322 47 392 76 407 105 475 111 498 152 503 199 542 262 561 139 570 227 587 0 607ZM1200 302 1141 382 1129 412 1107 439 1087 439 1076 469 1023 496 948 521 940 536 832 553 1200 602Z" />
      <use href={'#' + id('pine')} transform="translate(73 432) rotate(-12) scale(.95)" />
      <use href={'#' + id('pine')} transform="translate(127 515) rotate(18) scale(.65)" />
      <use href={'#' + id('pine')} transform="translate(156 522) scale(.38)" />
      <use href={'#' + id('pine')} transform="translate(1132 426) rotate(-13) scale(.74)" />
      <use href={'#' + id('pine')} transform="translate(1034 507) rotate(-20) scale(.39)" />
    </g>
    <g stroke="#0a1f22" strokeWidth="1.8" fill="none">
      <path d="M147 231q8-2 13 5 1-7 12-9m5-9q6 0 9 4 3-6 10-6m-67 22q4-2 8 3 2-4 8-5" />
    </g>
  </svg>;
});

export function TrialMoon() {
  const id = useId();
  return <svg aria-hidden="true" viewBox="0 0 180 180" className="mtr-moon">
    <defs>
      <clipPath id={id + 'shore'}><circle cx="90" cy="90" r="67" /></clipPath>
      <linearGradient id={id} x1=".4" y1="0" x2=".6" y2="1">
        <stop stopColor="#edd9ab" /><stop offset=".58" stopColor="#f9e2b1" stopOpacity=".58" />
        <stop offset=".97" stopColor="#96d4ba" stopOpacity=".06" />
      </linearGradient>
    </defs>
    <circle cx="90" cy="90" r="76" fill="none" stroke="#deb66d" strokeOpacity=".45" strokeDasharray="1 9 1 1 1 7" />
    <circle cx="90" cy="90" r="62" fill={'url(#' + id + ')'} />
    <g clipPath={'url(#' + id + 'shore)'}>
    <path d="M0 96q22-1 34-13l21-3 19-28 9 6 6 16 9 8 8-9 7 7 10 1 5 10 23-8 29 4v51H0Z" fill="#112c2d" opacity=".68" />
    <path d="M0 82 15 78 28 87 33 83 56 109 78 111 94 121 102 111 126 104 133 90 139 95 159 86 166 93 180 96v45H0Z" fill="#0b2125" />
    <path d="M1 131 135 126 36 121l45-3m26 14-81 5 92 1-31 3m-21 4 32 3-15 5" fill="none" stroke="#dfc18b" strokeOpacity=".55" strokeWidth="1.3" />
    </g>
    <path d="M92 119c-16-9 1-18 0-28 7 9 12 18 0 28Z" fill="#f5c276" />
    <path d="M92 119q-6-3 1-13 4 9-1 13Z" fill="#fff8d8" />
  </svg>;
}
