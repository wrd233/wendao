// Inline ink-and-gilt ornaments; no external font or image service.
export function Furnace({ grade }: { grade: string }) {
  return <svg className="g13-ding" viewBox="0 0 360 290" fill="none" aria-hidden="true">
    <g stroke="currentColor">
      <circle cx="180" cy="146" r="135" opacity=".22"/>
      <circle cx="180" cy="146" r="130" strokeDasharray="1 8" strokeWidth="4" opacity=".55"/>
      <circle cx="180" cy="146" r="113" opacity=".3"/>
      <path d="M38 146h23m238 0h23M180 4v23M180 265v24" opacity=".6"/>
      <path d="M172 72Q142 49 170 14M184 71C158 44 213 45 187 20M195 72Q228 57 210 39" opacity=".6"/>
      <g strokeWidth="3" fill="#18312e" strokeLinejoin="round">
        <path d="M109 136Q49 151 59 104L48 87Q96 76 81 112L105 116M251 136Q311 151 301 104L312 87Q264 76 279 112L255 116"/>
        <path d="M103 100Q137 77 162 79L169 65H191L198 79Q223 77 257 100Z"/>
        <path d="M116 210L103 247H120L143 220M244 210L257 247H240L217 220"/>
        <path d="M100 108H260Q236 132 263 158C302 242 58 242 97 158Q124 132 100 108Z"/>
      </g>
      <path d="M104 132Q180 140 256 132M95 158L128 161M265 158L232 161M123 212L141 197M237 212L219 197"/>
      <path d="M124 98Q143 86 168 85M236 98Q217 86 192 85M110 148l22 3 9-9M250 148l-22 3-9-9" opacity=".75"/>
      <circle cx="180" cy="176" r="45" fill="#0c201f"/>
      <path d="M180 136l40 40-40 40-40-40Z" opacity=".45"/>
      <path d="M130 237Q180 257 230 237M131 246Q180 269 229 246" stroke="#ec9765" strokeLinecap="round" strokeWidth="3"/>
    </g>
    <text x="180" y="188" fontSize={grade.length > 1 ? 24 : 36} fill="currentColor" textAnchor="middle">{grade}</text>
  </svg>
}

export function Vessel({ status }: { status?: string }) {
  const x = status === '到岸' ? 260 : status === '在途' ? 180 : 86
  return <svg className="g13-vessel" viewBox="0 0 360 128" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <g opacity=".46">
        <circle cx="263" cy="35" r="23" fill="#e4bf7330"/>
        <path d="M4 78L63 32L107 65L128 53L172 76L206 58L228 68L264 45L301 65L337 26L356 43"/>
        <path d="M4 60L23 47L66 74M146 75L205 38L255 76M265 76L329 56L356 71"/>
      </g>
      <g stroke="#8bbfae">
        <path d="M14 88Q84 95 142 88T254 90T346 88M23 102Q83 110 146 103T265 105L340 100M90 116H144M211 116H280"/>
      </g>
      <g transform={`translate(${x} 0)`} fill="#152829" strokeWidth="1.75">
        <path d="M-50 74Q0 82 50 74L37 90H-33Z"/>
        <path d="M0 76V9M-4 19L-44 64H-4ZM6 18Q41 38 41 67H6Z"/>
        <path d="M6 30L27 37M6 43L35 48M6 55L40 57M0 11L21 6L18 14Z"/>
      </g>
    </g>
  </svg>
}
