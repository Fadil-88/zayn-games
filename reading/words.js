// Zahra's Reading Book — extensible word sections, bespoke storybook SVG artwork,
// magical buddies (Unicorn, Dragon, Seahorse), and voice-recording manifest.
// To add a new section later: append an entry to READING_SECTIONS and add matching
// SVG keys to READING_ART (or provide an `emoji` fallback on each word object).

const READING_SECTIONS = [
  {
    id: "page5",
    title: "Page 5",
    subtitle: "3-Letter Words · Part 1",
    icon: "🦄",
    words: [
      { word: "bat", phonics: "b-a-t", art: "bat", label: "a wooden cricket bat" },
      { word: "bag", phonics: "b-a-g", art: "bag", label: "a purple and pink bag" },
      { word: "bed", phonics: "b-e-d", art: "bed", label: "a cozy bed" },
      { word: "bun", phonics: "b-u-n", art: "bun", label: "a golden bread bun" },
      { word: "box", phonics: "b-o-x", art: "box", label: "an open treasure box" },
      { word: "cat", phonics: "c-a-t", art: "cat", label: "a cute striped cat with a pink bow" },
      { word: "cap", phonics: "c-a-p", art: "cap", label: "a purple and pink cap" },
      { word: "can", phonics: "c-a-n", art: "can", label: "a garden watering can" },
      { word: "cup", phonics: "c-u-p", art: "cup", label: "a striped teacup" },
      { word: "man", phonics: "m-a-n", art: "man", label: "a smiling man sitting down" },
      { word: "mat", phonics: "m-a-t", art: "mat", label: "a woven striped floor mat" },
      { word: "mug", phonics: "m-u-g", art: "mug", label: "a warm lavender mug" },
      { word: "mop", phonics: "m-o-p", art: "mop", label: "a floor mop" },
      { word: "fan", phonics: "f-a-n", art: "fan", label: "a pretty folding hand fan" }
    ]
  },
  {
    id: "page6",
    title: "Page 6",
    subtitle: "3-Letter Words · Part 2",
    icon: "🐉",
    words: [
      { word: "pan", phonics: "p-a-n", art: "pan", label: "a shiny saucepan" },
      { word: "pen", phonics: "p-e-n", art: "pen", label: "a purple and gold fountain pen" },
      { word: "pin", phonics: "p-i-n", art: "pin", label: "a sewing pin with a pink pearl head" },
      { word: "pig", phonics: "p-i-g", art: "pig", label: "a happy pink pig" },
      { word: "dog", phonics: "d-o-g", art: "dog", label: "a friendly dog with a pink collar" },
      { word: "hat", phonics: "h-a-t", art: "hat", label: "a wide-brimmed sun hat" },
      { word: "rat", phonics: "r-a-t", art: "rat", label: "a grey rat nibbling cheese" },
      { word: "net", phonics: "n-e-t", art: "net", label: "a scoop net" },
      { word: "jam", phonics: "j-a-m", art: "jam", label: "a jar of pink strawberry jam with a spoon" },
      { word: "hut", phonics: "h-u-t", art: "hut", label: "a cozy wooden hut" },
      { word: "van", phonics: "v-a-n", art: "van", label: "a purple and coral covered van" },
      { word: "hen", phonics: "h-e-n", art: "hen", label: "a plump colorful hen" },
      { word: "sun", phonics: "s-u-n", art: "sun", label: "a golden sun rising by a palm tree" },
      { word: "leg", phonics: "l-e-g", art: "leg", label: "a bent leg wearing a sneaker" }
    ]
  }
];

// Custom inline SVG illustrations (viewBox 0 0 220 220).
// Every gradient/clipPath ID is uniquely prefixed with `art-<word>-` to avoid collisions.
const READING_ART = {
  bat: `<svg viewBox="0 0 220 220" role="img" aria-label="a wooden cricket bat" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-bat-wood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f7d7a3"/>
        <stop offset="55%" stop-color="#e4b06b"/>
        <stop offset="100%" stop-color="#c98b43"/>
      </linearGradient>
      <linearGradient id="art-bat-grip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ff69b4"/>
        <stop offset="50%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#8b5cf6"/>
      </linearGradient>
    </defs>
    <ellipse cx="114" cy="186" rx="70" ry="12" fill="#e9d5ff" opacity="0.7"/>
    <g transform="rotate(-38 110 112)">
      <!-- Blade -->
      <rect x="86" y="88" width="48" height="106" rx="9" fill="url(#art-bat-wood)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
      <!-- Center spine ridge -->
      <path d="M110 96 L110 186" stroke="#c98b43" stroke-width="4" stroke-linecap="round"/>
      <path d="M100 100 L100 182" stroke="#fff3d6" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
      <!-- Shoulder bevels -->
      <path d="M88 94 L103 82 L117 82 L132 94" fill="#e4b06b" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
      <!-- Rubber grip handle -->
      <rect x="102" y="20" width="16" height="64" rx="8" fill="url(#art-bat-grip)" stroke="#4c1d6e" stroke-width="5"/>
      <!-- Grip rings -->
      <path d="M103 34 H117 M103 46 H117 M103 58 H117 M103 70 H117" stroke="#ffffff" stroke-width="2.6" opacity="0.7"/>
      <!-- Top cap -->
      <ellipse cx="110" cy="21" rx="9" ry="4.5" fill="#fbbf24" stroke="#4c1d6e" stroke-width="3.5"/>
      <!-- Cute star sticker on blade -->
      <path d="M110 132 L113.5 140 L122 140.8 L115.5 146.5 L117.5 155 L110 150.5 L102.5 155 L104.5 146.5 L98 140.8 L106.5 140 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="2.4" stroke-linejoin="round"/>
    </g>
    <!-- Little red ball accent -->
    <circle cx="164" cy="160" r="18" fill="#fb7185" stroke="#4c1d6e" stroke-width="4.5"/>
    <path d="M150 150 Q164 160 176 171" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 3"/>
    <circle cx="158" cy="153" r="4" fill="#fff" opacity="0.6"/>
  </svg>`,

  bag: `<svg viewBox="0 0 220 220" role="img" aria-label="a purple and pink bag" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-bag-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#8b5cf6"/>
      </linearGradient>
      <linearGradient id="art-bag-flap" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff85c2"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="186" rx="70" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Back handle -->
    <path d="M82 86 C82 32 138 32 138 86" fill="none" stroke="#6d28d9" stroke-width="11" stroke-linecap="round"/>
    <path d="M82 86 C82 32 138 32 138 86" fill="none" stroke="#a78bfa" stroke-width="5" stroke-linecap="round"/>
    <!-- Main bag body -->
    <path d="M46 86 Q44 78 54 78 H166 Q176 78 174 86 L166 174 Q165 184 154 184 H66 Q55 184 54 174 Z" fill="url(#art-bag-body)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Bottom pink trim -->
    <path d="M55 162 H165 L164 174 Q163 183 153 183 H67 Q57 183 56 174 Z" fill="#f472b6" opacity="0.85"/>
    <path d="M55 162 H165" stroke="#4c1d6e" stroke-width="3.5"/>
    <!-- Front handle -->
    <path d="M74 86 C74 44 130 44 130 86" fill="none" stroke="#4c1d6e" stroke-width="13" stroke-linecap="round"/>
    <path d="M74 86 C74 44 130 44 130 86" fill="none" stroke="#f9a8d4" stroke-width="6.5" stroke-linecap="round"/>
    <!-- Curved flap -->
    <path d="M46 84 H174 L168 118 Q110 144 52 118 Z" fill="url(#art-bag-flap)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Stitching -->
    <path d="M56 112 Q110 135 164 112" fill="none" stroke="#fce7f3" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/>
    <!-- Gold star clasp -->
    <circle cx="110" cy="128" r="14" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <path d="M110 118 L112.8 124.2 L119.5 125 L114.4 129.4 L115.9 136 L110 132.5 L104.1 136 L105.6 129.4 L100.5 125 L107.2 124.2 Z" fill="#f59e0b" stroke="#4c1d6e" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- Gloss -->
    <path d="M60 94 Q60 90 66 90 H94" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
  </svg>`,

  bed: `<svg viewBox="0 0 220 220" role="img" aria-label="a cozy bed" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-bed-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#eab676"/>
        <stop offset="100%" stop-color="#b7793a"/>
      </linearGradient>
      <linearGradient id="art-bed-quilt" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#9333ea"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="184" rx="88" ry="11" fill="#e9d5ff" opacity="0.75"/>
    <!-- Headboard posts & arch -->
    <rect x="24" y="64" width="16" height="114" rx="6" fill="url(#art-bed-wood)" stroke="#4c1d6e" stroke-width="4.5"/>
    <path d="M36 80 Q68 58 100 80 L100 132 H36 Z" fill="#a855f7" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M68 78 L71 85 L78 86 L73 91 L74.5 98 L68 94.5 L61.5 98 L63 91 L58 86 L65 85 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="2" stroke-linejoin="round"/>
    <!-- Mattress base -->
    <path d="M38 118 L184 118 Q192 118 192 128 V154 H38 Z" fill="#fff7ed" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Fluffy pink pillow -->
    <path d="M44 110 Q42 86 68 86 Q94 86 98 108 Q96 122 70 122 Q46 122 44 110 Z" fill="#fbcfe8" stroke="#4c1d6e" stroke-width="4.5"/>
    <path d="M55 96 Q70 92 84 98" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
    <!-- Folded pink sheet collar -->
    <path d="M88 116 Q102 104 120 112 L124 148 H84 Z" fill="#f9a8d4" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Cozy purple quilt -->
    <path d="M112 110 H182 Q192 110 192 122 V154 H104 Q102 124 112 110 Z" fill="url(#art-bed-quilt)" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Hearts / dots on quilt -->
    <circle cx="136" cy="130" r="6" fill="#fbcfe8"/>
    <circle cx="164" cy="126" r="5" fill="#fde047"/>
    <circle cx="154" cy="142" r="5" fill="#f9a8d4"/>
    <circle cx="128" cy="144" r="4" fill="#e9d5ff"/>
    <!-- Wooden bed frame & footboard -->
    <rect x="28" y="148" width="164" height="16" rx="5" fill="url(#art-bed-wood)" stroke="#4c1d6e" stroke-width="4.5"/>
    <rect x="180" y="106" width="16" height="72" rx="6" fill="url(#art-bed-wood)" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Post finials -->
    <circle cx="32" cy="60" r="9" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <circle cx="188" cy="102" r="8" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Sparkle zzz -->
    <text x="136" y="76" font-family="Baloo 2, sans-serif" font-weight="800" font-size="24" fill="#9333ea">z</text>
    <text x="155" y="58" font-family="Baloo 2, sans-serif" font-weight="800" font-size="30" fill="#ec4899">z</text>
  </svg>`,

  bun: `<svg viewBox="0 0 220 220" role="img" aria-label="a golden bread bun" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="art-bun-top" cx="42%" cy="34%" r="68%">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="55%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </radialGradient>
    </defs>
    <!-- Plate -->
    <ellipse cx="110" cy="160" rx="86" ry="26" fill="#f3e8ff" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="110" cy="156" rx="68" ry="17" fill="#ffffff" stroke="#d8b4fe" stroke-width="3"/>
    <!-- Bun shadow -->
    <ellipse cx="110" cy="154" rx="62" ry="13" fill="#c084fc" opacity="0.25"/>
    <!-- Fluffy round bun body -->
    <path d="M40 144 C36 96 66 64 110 64 C154 64 184 96 180 144 C178 158 148 164 110 164 C72 164 42 158 40 144 Z" fill="url(#art-bun-top)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Golden braided creases -->
    <path d="M62 114 Q84 74 108 118" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <path d="M98 70 Q124 88 122 128" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <path d="M128 74 Q156 96 150 132" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <!-- Glossy shine -->
    <path d="M66 94 Q88 74 118 76" fill="none" stroke="#fff7ed" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
    <!-- Sesame seeds -->
    <ellipse cx="78" cy="100" rx="5" ry="2.6" transform="rotate(-24 78 100)" fill="#fffbeb"/>
    <ellipse cx="102" cy="86" rx="5" ry="2.6" transform="rotate(14 102 86)" fill="#fffbeb"/>
    <ellipse cx="132" cy="92" rx="5" ry="2.6" transform="rotate(30 132 92)" fill="#fffbeb"/>
    <ellipse cx="148" cy="112" rx="5" ry="2.6" transform="rotate(-12 148 112)" fill="#fffbeb"/>
    <ellipse cx="90" cy="122" rx="5" ry="2.6" transform="rotate(18 90 122)" fill="#fffbeb"/>
    <ellipse cx="118" cy="116" rx="5" ry="2.6" transform="rotate(-20 118 116)" fill="#fffbeb"/>
    <ellipse cx="64" cy="126" rx="4.5" ry="2.4" transform="rotate(-35 64 126)" fill="#fffbeb"/>
    <!-- Cute warm steam -->
    <path d="M84 48 Q78 36 86 24" fill="none" stroke="#f472b6" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    <path d="M112 44 Q118 30 110 18" fill="none" stroke="#c084fc" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    <path d="M138 50 Q132 38 140 26" fill="none" stroke="#f472b6" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
  </svg>`,

  box: `<svg viewBox="0 0 220 220" role="img" aria-label="an open treasure box" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-box-front" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f472b6"/>
        <stop offset="100%" stop-color="#db2777"/>
      </linearGradient>
      <linearGradient id="art-box-side" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <ellipse cx="112" cy="184" rx="76" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Open lid tilted back -->
    <polygon points="48,96 92,48 188,68 146,116" fill="#e879f9" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="48,96 92,48 96,62 62,102" fill="#a855f7" opacity="0.4"/>
    <!-- Inside dark cavity -->
    <polygon points="48,96 146,116 176,94 86,78" fill="#581c87" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Side face -->
    <polygon points="146,116 176,94 176,158 146,182" fill="url(#art-box-side)" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Front face -->
    <polygon points="48,96 146,116 146,182 48,160" fill="url(#art-box-front)" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Decorative ribbon stripe -->
    <polygon points="90,104 106,108 106,173 90,169" fill="#fde047" stroke="#4c1d6e" stroke-width="3.2" stroke-linejoin="round"/>
    <!-- Gold latch clasp -->
    <circle cx="98" cy="138" r="10" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <circle cx="98" cy="138" r="3.5" fill="#d97706"/>
    <!-- Side sparkles peeking out -->
    <path d="M114 96 L118 86 L122 96 L132 100 L122 104 L118 114 L114 104 L104 100 Z" fill="#fef08a" stroke="#4c1d6e" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="144" cy="84" r="5" fill="#67e8f9" stroke="#4c1d6e" stroke-width="2"/>
  </svg>`,

  cat: `<svg viewBox="0 0 220 220" role="img" aria-label="a cute striped cat with a pink bow" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-cat-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="186" rx="68" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Fluffy curled tail -->
    <path d="M148 158 C186 154 196 116 174 96 C164 88 152 96 158 106 C166 118 164 138 144 142" fill="url(#art-cat-fur)" stroke="#4c1d6e" stroke-width="5" stroke-linecap="round"/>
    <!-- Body -->
    <ellipse cx="112" cy="144" rx="44" ry="42" fill="url(#art-cat-fur)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Tabby stripes on body -->
    <path d="M134 128 Q144 130 150 124 M138 142 Q148 144 155 138" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
    <!-- Cream belly -->
    <ellipse cx="104" cy="150" rx="22" ry="26" fill="#fffbeb"/>
    <!-- Paws -->
    <ellipse cx="88" cy="180" rx="14" ry="9" fill="#fffbeb" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="122" cy="180" rx="14" ry="9" fill="#fffbeb" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Ears -->
    <path d="M68 82 L58 34 L96 58 Z" fill="url(#art-cat-fur)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M72 72 L66 47 L88 61 Z" fill="#f9a8d4"/>
    <path d="M138 82 L148 34 L110 58 Z" fill="url(#art-cat-fur)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M134 72 L140 47 L118 61 Z" fill="#f9a8d4"/>
    <!-- Head -->
    <ellipse cx="103" cy="84" rx="44" ry="37" fill="url(#art-cat-fur)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Forehead stripes -->
    <path d="M103 49 V62 M92 52 L95 62 M114 52 L111 62" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
    <!-- Eyes -->
    <circle cx="86" cy="82" r="6.5" fill="#2d134d"/>
    <circle cx="88" cy="80" r="2.2" fill="#fff"/>
    <circle cx="120" cy="82" r="6.5" fill="#2d134d"/>
    <circle cx="122" cy="80" r="2.2" fill="#fff"/>
    <!-- Blush cheeks -->
    <ellipse cx="73" cy="94" rx="8" ry="4.5" fill="#f472b6" opacity="0.55"/>
    <ellipse cx="133" cy="94" rx="8" ry="4.5" fill="#f472b6" opacity="0.55"/>
    <!-- Nose & happy mouth -->
    <path d="M97 90 H109 L103 97 Z" fill="#ec4899" stroke="#4c1d6e" stroke-width="2" stroke-linejoin="round"/>
    <path d="M103 97 Q96 106 90 100 M103 97 Q110 106 116 100" fill="none" stroke="#4c1d6e" stroke-width="3.2" stroke-linecap="round"/>
    <!-- Whiskers -->
    <path d="M68 88 L46 84 M68 95 L44 98 M138 88 L160 84 M138 95 L162 98" stroke="#4c1d6e" stroke-width="2.8" stroke-linecap="round"/>
    <!-- Pink ribbon bow at neck -->
    <path d="M84 114 Q103 122 122 114" fill="none" stroke="#ec4899" stroke-width="7" stroke-linecap="round"/>
    <path d="M103 120 L84 110 Q78 122 86 130 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
    <path d="M103 120 L122 110 Q128 122 120 130 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="103" cy="120" r="6" fill="#fde047" stroke="#4c1d6e" stroke-width="3"/>
  </svg>`,

  cap: `<svg viewBox="0 0 220 220" role="img" aria-label="a purple and pink cap" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-cap-crown" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="166" rx="78" ry="13" fill="#e9d5ff" opacity="0.75"/>
    <!-- Flat cap brim extending forward left -->
    <path d="M30 144 Q42 124 88 122 L126 134 Q90 156 36 156 Q26 154 30 144 Z" fill="#ec4899" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Brim underside highlight -->
    <path d="M38 148 Q74 148 110 138" fill="none" stroke="#fbcfe8" stroke-width="3.5" stroke-linecap="round"/>
    <!-- Cap dome -->
    <path d="M44 128 C44 68 92 52 132 58 C172 64 190 98 186 132 Q154 146 116 142 Q76 138 44 128 Z" fill="url(#art-cap-crown)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Seam panel lines -->
    <path d="M126 58 Q106 96 106 139" fill="none" stroke="#4c1d6e" stroke-width="3.2" opacity="0.55"/>
    <path d="M126 58 Q154 90 162 136" fill="none" stroke="#4c1d6e" stroke-width="3.2" opacity="0.55"/>
    <!-- White stitching -->
    <path d="M52 122 Q112 136 178 126" fill="none" stroke="#f5d0fe" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>
    <!-- Cute top button -->
    <circle cx="126" cy="56" r="10" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Shine -->
    <path d="M74 88 Q96 70 116 70" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.55"/>
  </svg>`,

  can: `<svg viewBox="0 0 220 220" role="img" aria-label="a garden watering can" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-can-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e879f9"/>
        <stop offset="55%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <ellipse cx="102" cy="182" rx="74" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Back curved carry handle -->
    <path d="M62 94 C40 42 124 38 118 90" fill="none" stroke="#4c1d6e" stroke-width="14" stroke-linecap="round"/>
    <path d="M62 94 C40 42 124 38 118 90" fill="none" stroke="#f9a8d4" stroke-width="6.5" stroke-linecap="round"/>
    <!-- Side rear handle -->
    <path d="M54 108 C18 112 18 158 56 164" fill="none" stroke="#4c1d6e" stroke-width="13" stroke-linecap="round"/>
    <path d="M54 108 C18 112 18 158 56 164" fill="none" stroke="#f472b6" stroke-width="5.5" stroke-linecap="round"/>
    <!-- Long angled spout -->
    <path d="M122 146 L176 88 L184 96 L128 164 Z" fill="url(#art-can-body)" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Sprinkler rose head -->
    <path d="M172 80 L194 98 L186 108 L164 90 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.2" stroke-linejoin="round"/>
    <ellipse cx="192" cy="87" rx="8" ry="14" transform="rotate(42 192 87)" fill="#fde047" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Water droplets coming out -->
    <circle cx="204" cy="108" r="4" fill="#38bdf8"/>
    <circle cx="196" cy="122" r="3.5" fill="#38bdf8"/>
    <circle cx="207" cy="130" r="3" fill="#7dd3fc"/>
    <!-- Main watering can body -->
    <rect x="52" y="92" width="76" height="82" rx="14" fill="url(#art-can-body)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Top rim opening -->
    <ellipse cx="90" cy="94" rx="38" ry="10" fill="#7c3aed" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="90" cy="94" rx="28" ry="5.5" fill="#4c1d6e" opacity="0.5"/>
    <!-- Cute daisy/flower badge on side -->
    <circle cx="90" cy="136" r="16" fill="#fff" stroke="#4c1d6e" stroke-width="3.2"/>
    <circle cx="90" cy="136" r="6" fill="#fde047" stroke="#4c1d6e" stroke-width="2"/>
    <circle cx="90" cy="126" r="4" fill="#f472b6"/>
    <circle cx="90" cy="146" r="4" fill="#f472b6"/>
    <circle cx="80" cy="136" r="4" fill="#f472b6"/>
    <circle cx="100" cy="136" r="4" fill="#f472b6"/>
  </svg>`,

  cup: `<svg viewBox="0 0 220 220" role="img" aria-label="a striped teacup" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-cup-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#fff1f7"/>
        <stop offset="65%" stop-color="#f9a8d4"/>
        <stop offset="100%" stop-color="#e879f9"/>
      </linearGradient>
    </defs>
    <!-- Saucer -->
    <ellipse cx="104" cy="170" rx="82" ry="20" fill="#d8b4fe" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="104" cy="166" rx="64" ry="12" fill="#fff" stroke="#c084fc" stroke-width="3"/>
    <!-- Handle -->
    <path d="M152 100 C190 92 192 146 146 144" fill="none" stroke="#4c1d6e" stroke-width="14" stroke-linecap="round"/>
    <path d="M152 100 C190 92 192 146 146 144" fill="none" stroke="#f472b6" stroke-width="6.5" stroke-linecap="round"/>
    <!-- Teacup bowl -->
    <path d="M44 92 H164 C162 152 136 168 104 168 C72 168 46 152 44 92 Z" fill="url(#art-cup-body)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Stripe bands -->
    <path d="M49 124 Q104 134 159 124" fill="none" stroke="#9333ea" stroke-width="9" stroke-linecap="round"/>
    <path d="M58 144 Q104 152 150 144" fill="none" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>
    <!-- Rim & warm cocoa/tea inside -->
    <ellipse cx="104" cy="92" rx="60" ry="15" fill="#fff" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="104" cy="94" rx="50" ry="10" fill="#b45309"/>
    <ellipse cx="94" cy="93" rx="18" ry="3.5" fill="#f59e0b" opacity="0.6"/>
    <!-- Gentle steam curls -->
    <path d="M84 68 Q74 52 86 38 Q96 26 86 16" fill="none" stroke="#c084fc" stroke-width="4.5" stroke-linecap="round" opacity="0.75"/>
    <path d="M118 68 Q128 52 116 38 Q106 26 116 16" fill="none" stroke="#f472b6" stroke-width="4.5" stroke-linecap="round" opacity="0.75"/>
  </svg>`,

  man: `<svg viewBox="0 0 220 220" role="img" aria-label="a smiling man sitting down" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="110" cy="184" rx="74" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Legs seated to the right like the book -->
    <path d="M90 156 L138 156 L168 176" fill="none" stroke="#4c1d6e" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M90 156 L138 156 L168 176" fill="none" stroke="#7c3aed" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Shoe -->
    <ellipse cx="174" cy="176" rx="16" ry="9" fill="#ec4899" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Back arm -->
    <path d="M80 116 L60 144 L96 156" fill="none" stroke="#4c1d6e" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M80 116 L60 144 L96 156" fill="none" stroke="#f4b589" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Shirt torso -->
    <path d="M68 96 Q90 88 108 100 L112 158 H70 Q64 128 68 96 Z" fill="#38bdf8" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Shirt collar -->
    <path d="M80 94 L94 108 L104 96" fill="#e0f2fe" stroke="#4c1d6e" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Front bent arm resting on knee -->
    <path d="M98 112 L124 134 L144 124" fill="none" stroke="#4c1d6e" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M98 112 L124 134 L144 124" fill="none" stroke="#f4b589" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Head -->
    <circle cx="98" cy="64" r="28" fill="#f4b589" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Short curly dark hair -->
    <path d="M72 62 C70 34 114 26 124 50 C110 42 90 44 76 62 Z" fill="#451a03" stroke="#4c1d6e" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Ear -->
    <circle cx="72" cy="67" r="6" fill="#f4b589" stroke="#4c1d6e" stroke-width="3.5"/>
    <!-- Friendly face -->
    <circle cx="94" cy="62" r="3.6" fill="#2d134d"/>
    <circle cx="112" cy="62" r="3.6" fill="#2d134d"/>
    <path d="M94 74 Q103 83 113 74" fill="none" stroke="#4c1d6e" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="87" cy="70" rx="5" ry="3" fill="#f472b6" opacity="0.45"/>
    <ellipse cx="119" cy="70" rx="5" ry="3" fill="#f472b6" opacity="0.45"/>
  </svg>`,

  mat: `<svg viewBox="0 0 220 220" role="img" aria-label="a woven striped floor mat" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-mat-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#9333ea"/>
      </linearGradient>
    </defs>
    <!-- Soft shadow -->
    <polygon points="36,158 188,158 206,174 20,174" fill="#d8b4fe" opacity="0.65"/>
    <!-- Left tassels/fringe -->
    <g stroke="#4c1d6e" stroke-width="4" stroke-linecap="round">
      <line x1="20" y1="88" x2="40" y2="88"/>
      <line x1="16" y1="106" x2="36" y2="106"/>
      <line x1="14" y1="124" x2="33" y2="124"/>
      <line x1="12" y1="142" x2="30" y2="142"/>
      <line x1="10" y1="158" x2="28" y2="158"/>
      <!-- Right tassels/fringe -->
      <line x1="180" y1="88" x2="200" y2="88"/>
      <line x1="184" y1="106" x2="204" y2="106"/>
      <line x1="187" y1="124" x2="206" y2="124"/>
      <line x1="190" y1="142" x2="208" y2="142"/>
      <line x1="192" y1="158" x2="210" y2="158"/>
    </g>
    <!-- Perspective rectangle mat -->
    <polygon points="44,78 176,78 196,164 24,164" fill="url(#art-mat-bg)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Woven horizontal stripes -->
    <polygon points="39,98 181,98 185,114 35,114" fill="#ff85c2"/>
    <polygon points="32,126 188,126 192,144 28,144" fill="#fde047"/>
    <!-- Diamond motif center -->
    <polygon points="110,94 140,120 110,146 80,120" fill="#ffffff" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="110,104 126,120 110,136 94,120" fill="#ec4899"/>
    <!-- Border edge accent -->
    <polygon points="44,78 176,78 196,164 24,164" fill="none" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Subtle texture dots -->
    <path d="M52 154 H168" stroke="#f5d0fe" stroke-width="3" stroke-dasharray="8 8" stroke-linecap="round"/>
  </svg>`,

  mug: `<svg viewBox="0 0 220 220" role="img" aria-label="a warm lavender mug" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-mug-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="45%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#7e22ce"/>
      </linearGradient>
    </defs>
    <ellipse cx="104" cy="184" rx="68" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Big sturdy C-handle -->
    <path d="M142 86 C188 84 188 156 142 154" fill="none" stroke="#4c1d6e" stroke-width="18" stroke-linecap="round"/>
    <path d="M142 86 C188 84 188 156 142 154" fill="none" stroke="#f472b6" stroke-width="9" stroke-linecap="round"/>
    <!-- Tall cylinder mug -->
    <rect x="46" y="64" width="102" height="118" rx="18" fill="url(#art-mug-body)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Cute pink heart on front -->
    <path d="M97 148 C97 148 70 128 70 112 C70 100 84 96 97 110 C110 96 124 100 124 112 C124 128 97 148 97 148 Z" fill="#fbcfe8" stroke="#4c1d6e" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Highlight bar -->
    <rect x="58" y="84" width="10" height="76" rx="5" fill="#fff" opacity="0.3"/>
    <!-- Rim & drink top -->
    <ellipse cx="97" cy="68" rx="51" ry="14" fill="#f3e8ff" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="97" cy="70" rx="42" ry="9" fill="#92400e"/>
    <!-- Marshmallow puffs! -->
    <ellipse cx="82" cy="70" rx="8" ry="5" fill="#fff" stroke="#4c1d6e" stroke-width="2"/>
    <ellipse cx="102" cy="68" rx="8" ry="5" fill="#fce7f3" stroke="#4c1d6e" stroke-width="2"/>
    <!-- Gentle steam -->
    <path d="M78 46 Q72 34 80 22" fill="none" stroke="#f472b6" stroke-width="4.2" stroke-linecap="round" opacity="0.75"/>
    <path d="M108 44 Q114 30 106 18" fill="none" stroke="#c084fc" stroke-width="4.2" stroke-linecap="round" opacity="0.75"/>
  </svg>`,

  mop: `<svg viewBox="0 0 220 220" role="img" aria-label="a floor mop" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-mop-stick" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f3d2a4"/>
        <stop offset="100%" stop-color="#c98b43"/>
      </linearGradient>
    </defs>
    <!-- Water puddle sparkle -->
    <ellipse cx="90" cy="180" rx="68" ry="16" fill="#bae6fd" opacity="0.7"/>
    <g transform="rotate(36 112 110)">
      <!-- Long handle -->
      <rect x="104" y="14" width="14" height="140" rx="7" fill="url(#art-mop-stick)" stroke="#4c1d6e" stroke-width="4.5"/>
      <!-- Pink grip cap -->
      <rect x="103" y="14" width="16" height="22" rx="8" fill="#ec4899" stroke="#4c1d6e" stroke-width="4"/>
      <!-- Metal clamp ferrule -->
      <rect x="96" y="142" width="30" height="18" rx="6" fill="#a855f7" stroke="#4c1d6e" stroke-width="4.5"/>
    </g>
    <!-- Fluffy cotton mop head strands spreading onto floor -->
    <g fill="#fff7ed" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round">
      <path d="M74 146 Q42 150 32 174 Q54 182 78 164 Z"/>
      <path d="M80 150 Q48 176 54 190 Q78 188 92 162 Z"/>
      <path d="M88 152 Q72 184 86 194 Q108 186 104 156 Z"/>
      <path d="M98 150 Q108 186 126 188 Q134 170 110 146 Z"/>
      <path d="M86 144 Q118 150 138 168 Q128 182 96 162 Z"/>
    </g>
    <!-- Cute pink collar band around mop strands -->
    <ellipse cx="86" cy="146" rx="18" ry="11" transform="rotate(36 86 146)" fill="#f472b6" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Soap bubbles! -->
    <circle cx="152" cy="154" r="10" fill="#e0f2fe" stroke="#38bdf8" stroke-width="3"/>
    <circle cx="150" cy="151" r="2.6" fill="#fff"/>
    <circle cx="170" cy="134" r="7" fill="#fae8ff" stroke="#e879f9" stroke-width="2.5"/>
    <circle cx="44" cy="128" r="8" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.8"/>
  </svg>`,

  fan: `<svg viewBox="0 0 220 220" role="img" aria-label="a pretty folding hand fan" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-fan-silk" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ff69b4"/>
        <stop offset="35%" stop-color="#e879f9"/>
        <stop offset="68%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="184" rx="52" ry="10" fill="#e9d5ff" opacity="0.7"/>
    <!-- Open pleated half-circle canopy -->
    <path d="M110 162 L24 98 A106 106 0 0 1 196 98 Z" fill="url(#art-fan-silk)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Scalloped lace top rim -->
    <path d="M24 98 A106 106 0 0 1 196 98" fill="none" stroke="#fde047" stroke-width="6.5" stroke-dasharray="10 8" stroke-linecap="round"/>
    <!-- Alternating lighter pleats -->
    <path d="M110 162 L52 72 L76 62 Z" fill="#fce7f3" opacity="0.45"/>
    <path d="M110 162 L100 56 L124 56 Z" fill="#fce7f3" opacity="0.45"/>
    <path d="M110 162 L148 62 L172 74 Z" fill="#fce7f3" opacity="0.45"/>
    <!-- Wooden ribs -->
    <g stroke="#4c1d6e" stroke-width="3.2" stroke-linecap="round">
      <line x1="110" y1="162" x2="48" y2="76"/>
      <line x1="110" y1="162" x2="75" y2="62"/>
      <line x1="110" y1="162" x2="100" y2="56"/>
      <line x1="110" y1="162" x2="124" y2="56"/>
      <line x1="110" y1="162" x2="148" y2="62"/>
      <line x1="110" y1="162" x2="174" y2="76"/>
    </g>
    <!-- Inner golden band arc -->
    <path d="M62 126 A60 60 0 0 1 158 126" fill="none" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>
    <!-- Decorative inner stars -->
    <circle cx="82" cy="94" r="5" fill="#fff"/>
    <circle cx="110" cy="84" r="6" fill="#fde047"/>
    <circle cx="138" cy="94" r="5" fill="#fff"/>
    <!-- Pivot pin -->
    <circle cx="110" cy="162" r="12" fill="#fde047" stroke="#4c1d6e" stroke-width="4.5"/>
    <circle cx="110" cy="162" r="4" fill="#ec4899"/>
    <!-- Cute tassel hanging down -->
    <path d="M110 174 L110 186" stroke="#ec4899" stroke-width="4"/>
    <path d="M104 196 L110 182 L116 196 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="2.6" stroke-linejoin="round"/>
  </svg>`,

  pan: `<svg viewBox="0 0 220 220" role="img" aria-label="a shiny saucepan" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-pan-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#f97316"/>
        <stop offset="35%" stop-color="#fb923c"/>
        <stop offset="70%" stop-color="#ea580c"/>
        <stop offset="100%" stop-color="#c2410c"/>
      </linearGradient>
    </defs>
    <ellipse cx="86" cy="176" rx="64" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Long tilted handle -->
    <path d="M134 114 L198 78" stroke="#4c1d6e" stroke-width="19" stroke-linecap="round"/>
    <path d="M134 114 L198 78" stroke="#a855f7" stroke-width="10" stroke-linecap="round"/>
    <!-- Hanging hole on handle end -->
    <circle cx="195" cy="80" r="4" fill="#fff"/>
    <!-- Pot body -->
    <path d="M32 98 H140 V152 C140 168 116 176 86 176 C56 176 32 168 32 152 Z" fill="url(#art-pan-body)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Copper shine reflection -->
    <rect x="46" y="114" width="12" height="46" rx="6" fill="#ffedd5" opacity="0.55"/>
    <!-- Top rim & shiny inside -->
    <ellipse cx="86" cy="98" rx="54" ry="16" fill="#fed7aa" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="86" cy="100" rx="44" ry="10" fill="#9a3412" opacity="0.55"/>
    <!-- Steam wisps -->
    <path d="M68 72 Q60 56 70 40" fill="none" stroke="#c084fc" stroke-width="4.5" stroke-linecap="round" opacity="0.8"/>
    <path d="M98 70 Q108 54 96 38" fill="none" stroke="#f472b6" stroke-width="4.5" stroke-linecap="round" opacity="0.8"/>
  </svg>`,

  pen: `<svg viewBox="0 0 220 220" role="img" aria-label="a purple and gold fountain pen" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-pen-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#e879f9"/>
        <stop offset="45%" stop-color="#9333ea"/>
        <stop offset="100%" stop-color="#6b21a8"/>
      </linearGradient>
    </defs>
    <!-- Scribble flourish -->
    <path d="M26 178 Q54 196 86 178 T146 184" fill="none" stroke="#ec4899" stroke-width="5" stroke-linecap="round"/>
    <g transform="rotate(42 110 110)">
      <!-- Rounded end cap -->
      <path d="M98 20 Q110 6 122 20 V38 H98 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
      <!-- Pen clip -->
      <rect x="122" y="28" width="6" height="46" rx="3" fill="#fde047" stroke="#4c1d6e" stroke-width="3"/>
      <!-- Main barrel -->
      <rect x="96" y="36" width="28" height="106" rx="6" fill="url(#art-pen-body)" stroke="#4c1d6e" stroke-width="5"/>
      <!-- Gold trim band -->
      <rect x="95" y="128" width="30" height="12" rx="3" fill="#fde047" stroke="#4c1d6e" stroke-width="3.5"/>
      <!-- Shine stripe -->
      <rect x="103" y="46" width="6" height="72" rx="3" fill="#fff" opacity="0.45"/>
      <!-- Grip cone -->
      <polygon points="98,140 122,140 118,162 102,162" fill="#f472b6" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
      <!-- Metallic fountain nib -->
      <path d="M100 160 L110 198 L120 160 Z" fill="#e2e8f0" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
      <line x1="110" y1="176" x2="110" y2="196" stroke="#4c1d6e" stroke-width="2.6"/>
      <circle cx="110" cy="175" r="3" fill="#4c1d6e"/>
    </g>
    <!-- Sparkle star -->
    <path d="M168 58 L171 67 L180 70 L171 73 L168 82 L165 73 L156 70 L165 67 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,

  pin: `<svg viewBox="0 0 220 220" role="img" aria-label="a sewing pin with a pink pearl head" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="art-pin-head" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffe4f3"/>
        <stop offset="45%" stop-color="#ff5ea8"/>
        <stop offset="100%" stop-color="#be185d"/>
      </radialGradient>
    </defs>
    <!-- Soft shadow -->
    <ellipse cx="110" cy="182" rx="68" ry="11" fill="#e9d5ff" opacity="0.7"/>
    <!-- Cute pincushion heart cushion underneath to give scale & context -->
    <path d="M52 168 Q52 132 104 132 Q156 132 156 168 Q156 184 104 184 Q52 184 52 168 Z" fill="#c084fc" stroke="#4c1d6e" stroke-width="4.5"/>
    <path d="M68 156 Q104 142 140 156" fill="none" stroke="#f5d0fe" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"/>
    <!-- Pin tilted into cushion -->
    <g transform="rotate(36 126 96)">
      <!-- Silver needle shaft -->
      <polygon points="122,60 130,60 126,170" fill="#e2e8f0" stroke="#4c1d6e" stroke-width="3.6" stroke-linejoin="round"/>
      <!-- Shiny metallic edge -->
      <line x1="125" y1="64" x2="126" y2="152" stroke="#fff" stroke-width="2.4"/>
      <!-- Oversized rosy-pink pearl head -->
      <circle cx="126" cy="46" r="24" fill="url(#art-pin-head)" stroke="#4c1d6e" stroke-width="4.8"/>
      <ellipse cx="117" cy="36" rx="7.5" ry="5" transform="rotate(-30 117 36)" fill="#fff" opacity="0.8"/>
    </g>
    <!-- Sparkles -->
    <path d="M74 60 L77 68 L85 71 L77 74 L74 82 L71 74 L63 71 L71 68 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,

  pig: `<svg viewBox="0 0 220 220" role="img" aria-label="a happy pink pig" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-pig-skin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fbcfe8"/>
        <stop offset="55%" stop-color="#f9a8d4"/>
        <stop offset="100%" stop-color="#f472b6"/>
      </linearGradient>
    </defs>
    <ellipse cx="112" cy="182" rx="78" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Curly tail -->
    <path d="M174 114 C194 110 198 92 184 90 C174 90 176 106 190 106 C202 106 206 94 198 86" fill="none" stroke="#ec4899" stroke-width="6" stroke-linecap="round"/>
    <!-- Back legs -->
    <rect x="136" y="142" width="18" height="36" rx="8" fill="#ec4899" stroke="#4c1d6e" stroke-width="4.5"/>
    <rect x="74" y="142" width="18" height="36" rx="8" fill="#ec4899" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Plump body -->
    <ellipse cx="118" cy="122" rx="60" ry="44" fill="url(#art-pig-skin)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Cute spots -->
    <circle cx="144" cy="108" r="10" fill="#ec4899" opacity="0.35"/>
    <!-- Front legs -->
    <rect x="64" y="146" width="18" height="36" rx="8" fill="#f9a8d4" stroke="#4c1d6e" stroke-width="4.5"/>
    <rect x="122" y="146" width="18" height="36" rx="8" fill="#f9a8d4" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Little purple hooves -->
    <path d="M64 172 H82 V176 Q82 182 73 182 Q64 182 64 176 Z" fill="#6b21a8"/>
    <path d="M122 172 H140 V176 Q140 182 131 182 Q122 182 122 176 Z" fill="#6b21a8"/>
    <!-- Head & Ears -->
    <path d="M56 76 L46 46 L78 62 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M88 68 L98 42 L112 72 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <ellipse cx="70" cy="102" rx="34" ry="30" fill="url(#art-pig-skin)" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Snout -->
    <ellipse cx="38" cy="108" rx="18" ry="15" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.5"/>
    <ellipse cx="32" cy="106" rx="3.4" ry="5" fill="#4c1d6e"/>
    <ellipse cx="44" cy="106" rx="3.4" ry="5" fill="#4c1d6e"/>
    <!-- Happy eye & rosy cheek -->
    <circle cx="68" cy="92" r="5.5" fill="#2d134d"/>
    <circle cx="70" cy="90" r="2" fill="#fff"/>
    <ellipse cx="78" cy="108" rx="7" ry="4.5" fill="#ec4899" opacity="0.45"/>
    <path d="M52 120 Q60 126 68 120" fill="none" stroke="#4c1d6e" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  dog: `<svg viewBox="0 0 220 220" role="img" aria-label="a friendly dog with a pink collar" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-dog-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f3d2a4"/>
        <stop offset="100%" stop-color="#d4955a"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="186" rx="76" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Wagging tail -->
    <path d="M162 110 C186 98 192 74 176 62" fill="none" stroke="#4c1d6e" stroke-width="15" stroke-linecap="round"/>
    <path d="M162 110 C186 98 192 74 176 62" fill="none" stroke="#d4955a" stroke-width="7.5" stroke-linecap="round"/>
    <!-- Far legs -->
    <rect x="82" y="138" width="16" height="44" rx="7" fill="#b7793a" stroke="#4c1d6e" stroke-width="4.5"/>
    <rect x="142" y="138" width="16" height="44" rx="7" fill="#b7793a" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Body -->
    <path d="M62 106 Q116 98 164 108 Q174 128 158 148 Q112 152 68 146 Z" fill="url(#art-dog-fur)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Near legs -->
    <rect x="66" y="138" width="18" height="46" rx="8" fill="url(#art-dog-fur)" stroke="#4c1d6e" stroke-width="4.5"/>
    <rect x="128" y="138" width="18" height="46" rx="8" fill="url(#art-dog-fur)" stroke="#4c1d6e" stroke-width="4.5"/>
    <!-- Cute pink collar + gold tag -->
    <path d="M56 108 Q74 122 96 108" fill="none" stroke="#ec4899" stroke-width="10" stroke-linecap="round"/>
    <circle cx="72" cy="122" r="7" fill="#fde047" stroke="#4c1d6e" stroke-width="3"/>
    <!-- Neck & head -->
    <path d="M52 72 Q68 50 96 62 Q108 82 94 108 Q70 118 48 102 Z" fill="url(#art-dog-fur)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Snout -->
    <path d="M48 80 Q24 80 24 94 Q24 108 50 104 Z" fill="#fef3c7" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <ellipse cx="26" cy="86" rx="7" ry="5.5" fill="#2d134d"/>
    <!-- Happy tongue -->
    <path d="M36 104 Q38 118 46 112" fill="#ff69b4" stroke="#4c1d6e" stroke-width="2.5" stroke-linecap="round"/>
    <!-- Floppy ear -->
    <path d="M84 62 Q108 68 102 104 Q88 110 82 94 Z" fill="#92400e" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Eye -->
    <circle cx="62" cy="78" r="5.5" fill="#2d134d"/>
    <circle cx="64" cy="76" r="2" fill="#fff"/>
  </svg>`,

  hat: `<svg viewBox="0 0 220 220" role="img" aria-label="a wide-brimmed sun hat" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-hat-straw" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="158" rx="88" ry="20" fill="#e9d5ff" opacity="0.75"/>
    <!-- Wide wavy sun brim -->
    <ellipse cx="110" cy="138" rx="92" ry="30" fill="url(#art-hat-straw)" stroke="#4c1d6e" stroke-width="5"/>
    <ellipse cx="110" cy="138" rx="76" ry="22" fill="none" stroke="#d97706" stroke-width="2.6" stroke-dasharray="7 5" opacity="0.7"/>
    <!-- Hat crown -->
    <path d="M62 128 C60 66 82 52 110 52 C138 52 160 66 158 128 Z" fill="url(#art-hat-straw)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Purple & pink ribbon band -->
    <path d="M62 112 Q110 128 158 112 V128 Q110 144 62 128 Z" fill="#a855f7" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Pretty pink bow on side -->
    <path d="M138 120 L156 106 Q164 118 156 128 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
    <path d="M138 120 L122 108 Q116 120 124 130 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="138" cy="120" r="6" fill="#fde047" stroke="#4c1d6e" stroke-width="2.8"/>
    <!-- Shine -->
    <path d="M84 80 Q96 64 114 64" fill="none" stroke="#fffbeb" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
  </svg>`,

  rat: `<svg viewBox="0 0 220 220" role="img" aria-label="a grey rat nibbling cheese" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="110" cy="176" rx="82" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Long curvy pink tail -->
    <path d="M150 152 C188 156 200 132 184 118 C170 106 164 128 178 134" fill="none" stroke="#f472b6" stroke-width="7" stroke-linecap="round"/>
    <!-- Grey plump body -->
    <path d="M62 146 C62 102 120 92 152 120 C166 134 162 158 142 162 H74 C64 162 60 154 62 146 Z" fill="#94a3b8" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Back ear -->
    <circle cx="96" cy="96" r="14" fill="#cbd5e1" stroke="#4c1d6e" stroke-width="4.5"/>
    <circle cx="96" cy="96" r="7.5" fill="#f9a8d4"/>
    <!-- Head tapering to snout -->
    <path d="M40 134 C46 106 72 92 98 104 C112 114 106 142 84 148 C62 152 40 144 40 134 Z" fill="#cbd5e1" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Front ear -->
    <circle cx="82" cy="100" r="13" fill="#cbd5e1" stroke="#4c1d6e" stroke-width="4.5"/>
    <circle cx="82" cy="100" r="6.5" fill="#f9a8d4"/>
    <!-- Eye & rosy nose -->
    <circle cx="68" cy="122" r="4.8" fill="#2d134d"/>
    <circle cx="69.5" cy="120.5" r="1.6" fill="#fff"/>
    <circle cx="40" cy="134" r="6.5" fill="#ec4899" stroke="#4c1d6e" stroke-width="2.5"/>
    <!-- Whiskers -->
    <path d="M46 132 L22 124 M46 136 L20 138 M46 140 L24 150" stroke="#4c1d6e" stroke-width="2.4" stroke-linecap="round"/>
    <!-- Little pink paws -->
    <ellipse cx="90" cy="162" rx="10" ry="6" fill="#f9a8d4" stroke="#4c1d6e" stroke-width="3.2"/>
    <ellipse cx="132" cy="162" rx="12" ry="6.5" fill="#f9a8d4" stroke="#4c1d6e" stroke-width="3.2"/>
    <!-- Yellow cheese wedge in front! -->
    <polygon points="18,170 60,144 74,170" fill="#fde047" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="46" cy="161" r="4" fill="#f59e0b"/>
    <circle cx="60" cy="164" r="3" fill="#f59e0b"/>
    <circle cx="36" cy="165" r="2.6" fill="#f59e0b"/>
  </svg>`,

  net: `<svg viewBox="0 0 220 220" role="img" aria-label="a scoop net" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="106" cy="182" rx="68" ry="12" fill="#e9d5ff" opacity="0.7"/>
    <!-- Handle extending top-right -->
    <line x1="126" y1="98" x2="196" y2="38" stroke="#4c1d6e" stroke-width="16" stroke-linecap="round"/>
    <line x1="126" y1="98" x2="196" y2="38" stroke="#f59e0b" stroke-width="8" stroke-linecap="round"/>
    <!-- Hanging purple mesh basket pouch -->
    <path d="M36 112 C42 178 136 184 146 118 Z" fill="#f3e8ff" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Cross-hatch mesh lines -->
    <g stroke="#a855f7" stroke-width="2.8" fill="none">
      <path d="M52 114 Q62 152 84 166"/>
      <path d="M74 114 Q86 154 108 164"/>
      <path d="M98 114 Q108 148 126 154"/>
      <path d="M122 116 Q128 136 138 142"/>
      <path d="M40 130 Q92 146 142 132"/>
      <path d="M52 148 Q96 164 132 148"/>
    </g>
    <!-- Pink hoop rim -->
    <ellipse cx="90" cy="112" rx="56" ry="22" transform="rotate(-10 90 112)" fill="none" stroke="#4c1d6e" stroke-width="14"/>
    <ellipse cx="90" cy="112" rx="56" ry="22" transform="rotate(-10 90 112)" fill="none" stroke="#ff69b4" stroke-width="7"/>
    <!-- Tiny butterfly sparkle fluttering above net! -->
    <path d="M72 64 C56 44 48 66 66 72 C52 80 62 90 72 78 C82 90 92 80 78 72 C96 66 88 44 72 64 Z" fill="#c084fc" stroke="#4c1d6e" stroke-width="2.8" stroke-linejoin="round"/>
    <line x1="72" y1="62" x2="72" y2="78" stroke="#4c1d6e" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  jam: `<svg viewBox="0 0 220 220" role="img" aria-label="a jar of pink strawberry jam with a spoon" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-jam-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fb7185"/>
        <stop offset="100%" stop-color="#e11d48"/>
      </linearGradient>
    </defs>
    <ellipse cx="102" cy="184" rx="76" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Glass jar outline & jam inside -->
    <rect x="46" y="70" width="92" height="108" rx="22" fill="#fff1f2" stroke="#4c1d6e" stroke-width="5"/>
    <path d="M51 98 Q72 104 92 98 Q112 92 133 98 V156 Q133 173 114 173 H70 Q51 173 51 156 Z" fill="url(#art-jam-fill)"/>
    <!-- Little strawberry seeds floating inside jam -->
    <circle cx="64" cy="112" r="2.2" fill="#fecdd3"/>
    <circle cx="120" cy="120" r="2.2" fill="#fecdd3"/>
    <circle cx="66" cy="160" r="2.4" fill="#fecdd3"/>
    <circle cx="116" cy="162" r="2.4" fill="#fecdd3"/>
    <!-- Glossy vertical reflection -->
    <rect x="57" y="84" width="10" height="72" rx="5" fill="#fff" opacity="0.5"/>
    <!-- Jar neck & checkered fabric lid -->
    <rect x="54" y="54" width="76" height="22" rx="7" fill="#c084fc" stroke="#4c1d6e" stroke-width="4.5"/>
    <path d="M48 54 Q92 42 136 54 Q138 66 130 68 Q116 62 104 68 Q92 62 80 68 Q68 62 54 68 Q46 66 48 54 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- Cream label featuring a CUTE STRAWBERRY ICON (no letters!) -->
    <rect x="60" y="108" width="64" height="46" rx="10" fill="#fffbeb" stroke="#4c1d6e" stroke-width="3.5"/>
    <!-- Strawberry icon on label -->
    <path d="M92 146 C76 136 74 118 92 120 C110 118 108 136 92 146 Z" fill="#f43f5e" stroke="#4c1d6e" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M84 120 L92 114 L100 120 L95 123 L92 119 L89 123 Z" fill="#22c55e" stroke="#4c1d6e" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="87" cy="129" r="1.6" fill="#fef08a"/>
    <circle cx="97" cy="129" r="1.6" fill="#fef08a"/>
    <circle cx="92" cy="136" r="1.6" fill="#fef08a"/>
    <!-- Silver spoon resting next to jar with jam dollop -->
    <path d="M168 92 L182 170" stroke="#4c1d6e" stroke-width="11" stroke-linecap="round"/>
    <path d="M168 92 L182 170" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="166" cy="84" rx="14" ry="20" transform="rotate(-10 166 84)" fill="#e2e8f0" stroke="#4c1d6e" stroke-width="4"/>
    <ellipse cx="166" cy="84" rx="9" ry="12" transform="rotate(-10 166 84)" fill="#f43f5e"/>
    <circle cx="163" cy="79" r="2.6" fill="#fff" opacity="0.7"/>
  </svg>`,

  hut: `<svg viewBox="0 0 220 220" role="img" aria-label="a cozy wooden hut" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-hut-roof" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fb7185"/>
        <stop offset="100%" stop-color="#c084fc"/>
      </linearGradient>
    </defs>
    <!-- Green grass patch -->
    <ellipse cx="110" cy="182" rx="88" ry="16" fill="#bbf7d0" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Log walls -->
    <rect x="46" y="102" width="128" height="78" rx="6" fill="#eab676" stroke="#4c1d6e" stroke-width="5"/>
    <!-- Horizontal log lines -->
    <g stroke="#92400e" stroke-width="3.4">
      <line x1="48" y1="122" x2="172" y2="122"/>
      <line x1="48" y1="142" x2="172" y2="142"/>
      <line x1="48" y1="162" x2="172" y2="162"/>
    </g>
    <!-- Cozy rounded wooden door -->
    <path d="M90 180 V136 A20 20 0 0 1 130 136 V180 Z" fill="#9333ea" stroke="#4c1d6e" stroke-width="4.5"/>
    <circle cx="120" cy="158" r="4.5" fill="#fde047" stroke="#4c1d6e" stroke-width="2"/>
    <!-- Little glowing window -->
    <rect x="58" y="128" width="22" height="22" rx="5" fill="#fef08a" stroke="#4c1d6e" stroke-width="3.5"/>
    <line x1="69" y1="128" x2="69" y2="150" stroke="#4c1d6e" stroke-width="2.6"/>
    <line x1="58" y1="139" x2="80" y2="139" stroke="#4c1d6e" stroke-width="2.6"/>
    <!-- Flower box window right -->
    <rect x="140" y="128" width="22" height="22" rx="5" fill="#fef08a" stroke="#4c1d6e" stroke-width="3.5"/>
    <line x1="151" y1="128" x2="151" y2="150" stroke="#4c1d6e" stroke-width="2.6"/>
    <line x1="140" y1="139" x2="162" y2="139" stroke="#4c1d6e" stroke-width="2.6"/>
    <!-- Pitched storybook roof -->
    <path d="M24 112 L110 38 L196 112 Z" fill="url(#art-hut-roof)" stroke="#4c1d6e" stroke-width="5.5" stroke-linejoin="round"/>
    <!-- Roof thatch/shingle lines -->
    <path d="M46 94 Q110 100 174 94 M68 74 Q110 80 152 74" fill="none" stroke="#fce7f3" stroke-width="4" stroke-dasharray="10 8" stroke-linecap="round"/>
    <!-- Little heart emblem on gable -->
    <circle cx="110" cy="78" r="10" fill="#fde047" stroke="#4c1d6e" stroke-width="3"/>
    <!-- Little cute pink flowers on grass -->
    <circle cx="34" cy="178" r="6" fill="#ff69b4"/>
    <circle cx="34" cy="178" r="2.5" fill="#fde047"/>
    <circle cx="186" cy="178" r="6" fill="#c084fc"/>
    <circle cx="186" cy="178" r="2.5" fill="#fde047"/>
  </svg>`,

  van: `<svg viewBox="0 0 220 220" role="img" aria-label="a purple and coral covered van" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-van-top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f3e8ff"/>
        <stop offset="100%" stop-color="#d8b4fe"/>
      </linearGradient>
    </defs>
    <ellipse cx="106" cy="176" rx="86" ry="12" fill="#e9d5ff" opacity="0.75"/>
    <!-- Tow shaft bar sticking out right (matches storybook covered van/wagon) -->
    <line x1="158" y1="138" x2="204" y2="156" stroke="#4c1d6e" stroke-width="11" stroke-linecap="round"/>
    <line x1="158" y1="138" x2="204" y2="156" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
    <!-- Arched canvas roof canopy -->
    <path d="M36 116 V78 Q36 42 96 42 Q156 42 156 78 V116 Z" fill="url(#art-van-top)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Canopy stripe seams -->
    <path d="M72 44 V116 M120 44 V116" stroke="#a855f7" stroke-width="3.5" opacity="0.6"/>
    <!-- Small side window -->
    <rect x="116" y="70" width="28" height="28" rx="7" fill="#bae6fd" stroke="#4c1d6e" stroke-width="4"/>
    <line x1="122" y1="76" x2="132" y2="76" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <!-- Wooden/coral lower van body -->
    <path d="M28 112 H164 Q170 112 170 120 V142 H28 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <rect x="34" y="122" width="128" height="10" rx="4" fill="#a855f7"/>
    <!-- Headlight -->
    <circle cx="166" cy="126" r="7" fill="#fde047" stroke="#4c1d6e" stroke-width="3"/>
    <!-- Back spoked wheel -->
    <circle cx="66" cy="156" r="24" fill="#fde047" stroke="#4c1d6e" stroke-width="5"/>
    <circle cx="66" cy="156" r="16" fill="#fff"/>
    <g stroke="#4c1d6e" stroke-width="3">
      <line x1="66" y1="138" x2="66" y2="174"/>
      <line x1="48" y1="156" x2="84" y2="156"/>
      <line x1="53" y1="143" x2="79" y2="169"/>
      <line x1="79" y1="143" x2="53" y2="169"/>
    </g>
    <circle cx="66" cy="156" r="6" fill="#ec4899" stroke="#4c1d6e" stroke-width="3"/>
    <!-- Front spoked wheel -->
    <circle cx="136" cy="156" r="24" fill="#fde047" stroke="#4c1d6e" stroke-width="5"/>
    <circle cx="136" cy="156" r="16" fill="#fff"/>
    <g stroke="#4c1d6e" stroke-width="3">
      <line x1="136" y1="138" x2="136" y2="174"/>
      <line x1="118" y1="156" x2="154" y2="156"/>
      <line x1="123" y1="143" x2="149" y2="169"/>
      <line x1="149" y1="143" x2="123" y2="169"/>
    </g>
    <circle cx="136" cy="156" r="6" fill="#ec4899" stroke="#4c1d6e" stroke-width="3"/>
  </svg>`,

  hen: `<svg viewBox="0 0 220 220" role="img" aria-label="a plump colorful hen" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-hen-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fef3c7"/>
        <stop offset="100%" stop-color="#fb923c"/>
      </linearGradient>
    </defs>
    <ellipse cx="108" cy="186" rx="64" ry="11" fill="#e9d5ff" opacity="0.75"/>
    <!-- Legs & feet -->
    <path d="M92 156 V182 M80 182 H104" stroke="#f59e0b" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M126 156 V182 M114 182 H138" stroke="#f59e0b" stroke-width="6.5" stroke-linecap="round"/>
    <!-- Tail feathers fanning up left -->
    <path d="M62 118 C36 98 30 62 56 66 C66 48 84 68 78 96 Z" fill="#a855f7" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M56 122 C28 118 26 88 52 92 Z" fill="#ec4899" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Plump hen body + neck rising right -->
    <path d="M60 116 C60 88 94 94 114 88 C126 62 162 58 164 88 C166 138 148 166 108 166 C74 166 56 146 60 116 Z" fill="url(#art-hen-body)" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <!-- Bright red comb on top of head -->
    <path d="M132 62 C126 42 142 36 146 52 C152 34 168 42 160 58 C172 52 174 68 160 72 Z" fill="#f43f5e" stroke="#4c1d6e" stroke-width="3.8" stroke-linejoin="round"/>
    <!-- Beak & wattle -->
    <polygon points="160,78 188,88 160,96" fill="#fde047" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="162" cy="100" rx="6" ry="9" fill="#f43f5e" stroke="#4c1d6e" stroke-width="3"/>
    <!-- Speckled wing -->
    <path d="M78 116 Q116 102 128 128 Q112 152 80 140 Q70 130 78 116 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M90 124 Q98 130 106 124 M102 134 Q110 140 118 134" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>
    <!-- Eye -->
    <circle cx="148" cy="80" r="5" fill="#2d134d"/>
    <circle cx="150" cy="78" r="1.8" fill="#fff"/>
  </svg>`,

  sun: `<svg viewBox="0 0 220 220" role="img" aria-label="a golden sun rising by a palm tree" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="art-sun-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f3e8ff"/>
        <stop offset="65%" stop-color="#fce7f3"/>
        <stop offset="100%" stop-color="#fed7aa"/>
      </linearGradient>
      <radialGradient id="art-sun-glow" cx="50%" cy="70%" r="60%">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="60%" stop-color="#fbbf24"/>
        <stop offset="100%" stop-color="#f97316"/>
      </radialGradient>
      <clipPath id="art-sun-clip">
        <rect x="14" y="18" width="192" height="184" rx="28"/>
      </clipPath>
    </defs>
    <!-- Rounded storybook sky scene -->
    <g clip-path="url(#art-sun-clip)">
      <rect x="14" y="18" width="192" height="184" fill="url(#art-sun-sky)"/>
      <!-- Sun rays -->
      <g stroke="#fb923c" stroke-width="7" stroke-linecap="round">
        <line x1="94" y1="42" x2="94" y2="68"/>
        <line x1="48" y1="64" x2="66" y2="82"/>
        <line x1="140" y1="64" x2="122" y2="82"/>
        <line x1="26" y1="108" x2="50" y2="112"/>
        <line x1="162" y1="108" x2="138" y2="112"/>
        <line x1="68" y1="48" x2="78" y2="70"/>
        <line x1="120" y1="48" x2="110" y2="70"/>
      </g>
      <!-- Rising sun -->
      <circle cx="94" cy="134" r="46" fill="url(#art-sun-glow)" stroke="#4c1d6e" stroke-width="4.5"/>
      <!-- Warm gentle smile on sun -->
      <circle cx="80" cy="122" r="4" fill="#4c1d6e"/>
      <circle cx="108" cy="122" r="4" fill="#4c1d6e"/>
      <path d="M84 132 Q94 141 104 132" fill="none" stroke="#4c1d6e" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Rolling horizon water & hills -->
      <rect x="14" y="144" width="192" height="58" fill="#c084fc"/>
      <path d="M14 148 Q70 132 132 150 T206 142 V202 H14 Z" fill="#9333ea"/>
      <!-- Tropical palm tree on right (matching book!) -->
      <path d="M166 176 Q170 130 154 90" fill="none" stroke="#4c1d6e" stroke-width="14" stroke-linecap="round"/>
      <path d="M166 176 Q170 130 154 90" fill="none" stroke="#b45309" stroke-width="7" stroke-linecap="round"/>
      <!-- Palm fronds -->
      <path d="M154 90 Q124 68 112 92 Q132 86 154 92 Z" fill="#22c55e" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M154 90 Q138 56 164 52 Q160 72 154 90 Z" fill="#16a34a" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M154 90 Q186 58 202 82 Q178 82 154 92 Z" fill="#22c55e" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M154 92 Q188 94 196 116 Q174 106 154 96 Z" fill="#16a34a" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
      <!-- Golden sun shimmer on water -->
      <rect x="64" y="158" width="60" height="7" rx="3.5" fill="#fde047" opacity="0.8"/>
      <rect x="78" y="172" width="32" height="6" rx="3" fill="#fde047" opacity="0.65"/>
    </g>
    <rect x="14" y="18" width="192" height="184" rx="28" fill="none" stroke="#4c1d6e" stroke-width="4.5"/>
  </svg>`,

  leg: `<svg viewBox="0 0 220 220" role="img" aria-label="a bent leg wearing a sneaker" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="116" cy="186" rx="70" ry="11" fill="#e9d5ff" opacity="0.75"/>
    <!-- Bent lower leg/shin -->
    <path d="M118 68 L138 158" stroke="#4c1d6e" stroke-width="34" stroke-linecap="round"/>
    <path d="M118 68 L138 158" stroke="#f4b589" stroke-width="24" stroke-linecap="round"/>
    <!-- Purple sock -->
    <path d="M130 126 L138 158" stroke="#a855f7" stroke-width="25" stroke-linecap="round"/>
    <path d="M118 124 L144 118" stroke="#fde047" stroke-width="6" stroke-linecap="round"/>
    <!-- Upper leg/thigh bent left -->
    <path d="M36 92 L118 68" stroke="#4c1d6e" stroke-width="44" stroke-linecap="round"/>
    <path d="M36 92 L118 68" stroke="#f4b589" stroke-width="34" stroke-linecap="round"/>
    <!-- Cute pink shorts -->
    <path d="M22 68 L82 50 L98 102 L38 120 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M76 58 L90 100" stroke="#fce7f3" stroke-width="3.5" stroke-dasharray="5 5"/>
    <!-- Comfy purple & pink sneaker -->
    <path d="M118 160 L152 146 L186 164 Q194 176 184 182 H122 Q112 182 118 160 Z" fill="#9333ea" stroke="#4c1d6e" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- White sole -->
    <rect x="118" y="172" width="72" height="10" rx="5" fill="#fff" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Pink shoelaces -->
    <path d="M150 152 L162 158 M158 148 L170 154" stroke="#fbcfe8" stroke-width="4" stroke-linecap="round"/>
    <!-- Motion sparkle near knee -->
    <path d="M158 58 Q174 64 174 84" fill="none" stroke="#c084fc" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
  </svg>`
};

// Three magical buddies Zahra loves — Unicorn, Baby Dragon, and Seahorse (viewBox 0 0 120 120).
const BUDDY_ART = {
  unicorn: `<svg viewBox="0 0 120 120" role="img" aria-label="Sparkle the Unicorn" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="buddy-unicorn-mane" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ff69b4"/>
        <stop offset="50%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <!-- Fluffy mane behind neck -->
    <path d="M52 38 C28 42 22 72 34 94 C44 84 48 68 56 58 Z" fill="url(#buddy-unicorn-mane)" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Neck & body -->
    <path d="M40 108 C42 78 52 60 66 56 L82 108 Z" fill="#ffffff" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Magical golden spiral horn -->
    <polygon points="74,40 84,8 88,42" fill="#fde047" stroke="#4c1d6e" stroke-width="3.6" stroke-linejoin="round"/>
    <line x1="79" y1="24" x2="86" y2="27" stroke="#f59e0b" stroke-width="2.5"/>
    <line x1="77" y1="32" x2="87" y2="35" stroke="#f59e0b" stroke-width="2.5"/>
    <!-- Cute white ear -->
    <path d="M60 40 L54 22 L70 34 Z" fill="#fff" stroke="#4c1d6e" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M60 35 L58 27 L65 33 Z" fill="#f9a8d4"/>
    <!-- Friendly head & snout -->
    <path d="M48 56 C48 34 86 30 92 50 L102 64 C104 72 96 80 86 78 L60 76 C50 74 48 66 48 56 Z" fill="#ffffff" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Pink snout tip -->
    <ellipse cx="94" cy="68" rx="8" ry="8" fill="#fbcfe8"/>
    <circle cx="96" cy="67" r="2.2" fill="#4c1d6e"/>
    <!-- Forelock tuft -->
    <path d="M52 44 Q62 28 76 42 Q64 46 56 54 Z" fill="#ff69b4" stroke="#4c1d6e" stroke-width="3.4" stroke-linejoin="round"/>
    <!-- Sparkling eye & blush -->
    <circle cx="72" cy="56" r="4.5" fill="#2d134d"/>
    <circle cx="73.5" cy="54.2" r="1.6" fill="#fff"/>
    <ellipse cx="64" cy="66" rx="5.5" ry="3.5" fill="#f472b6" opacity="0.55"/>
    <!-- Sparkle stars -->
    <path d="M24 30 L26.5 36 L32 38 L26.5 40 L24 46 L21.5 40 L16 38 L21.5 36 Z" fill="#fde047"/>
  </svg>`,

  dragon: `<svg viewBox="0 0 120 120" role="img" aria-label="Pip the Baby Dragon" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="buddy-dragon-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <!-- Little wing -->
    <path d="M46 68 C20 42 16 64 26 78 C36 74 42 82 50 82 Z" fill="#f472b6" stroke="#4c1d6e" stroke-width="3.8" stroke-linejoin="round"/>
    <!-- Cute curled tail -->
    <path d="M40 94 C18 98 14 82 26 80" fill="none" stroke="#9333ea" stroke-width="10" stroke-linecap="round"/>
    <polygon points="18,78 28,72 28,84" fill="#fde047" stroke="#4c1d6e" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- Body -->
    <ellipse cx="64" cy="84" rx="28" ry="26" fill="url(#buddy-dragon-body)" stroke="#4c1d6e" stroke-width="4"/>
    <ellipse cx="68" cy="88" rx="14" ry="17" fill="#fbcfe8"/>
    <!-- Cute gold horns -->
    <path d="M52 34 L44 16 L60 28 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M74 30 L82 14 L86 34 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="3.4" stroke-linejoin="round"/>
    <!-- Head -->
    <ellipse cx="68" cy="48" rx="28" ry="23" fill="url(#buddy-dragon-body)" stroke="#4c1d6e" stroke-width="4"/>
    <!-- Happy smiling snout -->
    <ellipse cx="90" cy="52" rx="14" ry="11" fill="#d8b4fe" stroke="#4c1d6e" stroke-width="3.5"/>
    <circle cx="94" cy="49" r="2" fill="#4c1d6e"/>
    <path d="M84 56 Q90 61 97 56" fill="none" stroke="#4c1d6e" stroke-width="2.6" stroke-linecap="round"/>
    <!-- Big cute eye -->
    <circle cx="72" cy="44" r="5" fill="#2d134d"/>
    <circle cx="73.6" cy="42.4" r="1.8" fill="#fff"/>
    <ellipse cx="60" cy="54" rx="5.5" ry="3.5" fill="#f472b6" opacity="0.6"/>
    <!-- Tiny floating heart sparkle -->
    <path d="M104 30 C104 26 98 25 98 30 C98 34 104 38 104 38 C104 38 110 34 110 30 C110 25 104 26 104 30 Z" fill="#ff69b4"/>
  </svg>`,

  seahorse: `<svg viewBox="0 0 120 120" role="img" aria-label="Coral the Seahorse" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="buddy-seahorse-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff85c2"/>
        <stop offset="55%" stop-color="#e879f9"/>
        <stop offset="100%" stop-color="#a855f7"/>
      </linearGradient>
    </defs>
    <!-- Cute tiny fin -->
    <path d="M46 66 L26 56 L30 78 Z" fill="#fde047" stroke="#4c1d6e" stroke-width="3.4" stroke-linejoin="round"/>
    <!-- Dorsal crest spines -->
    <path d="M46 30 L34 24 L42 40 L30 44 L44 52" fill="#fde047" stroke="#4c1d6e" stroke-width="3" stroke-linejoin="round"/>
    <!-- Curved S-shape body & curled tail -->
    <path d="M56 26 C78 26 84 44 76 54 L94 56 C98 56 98 64 92 64 L74 62 C86 76 80 96 66 104 C50 112 38 100 44 88 C48 80 58 84 56 92 C54 96 62 96 64 90 C68 78 52 78 46 64 C40 48 44 26 56 26 Z" fill="url(#buddy-seahorse-body)" stroke="#4c1d6e" stroke-width="4" stroke-linejoin="round"/>
    <!-- Belly stripes -->
    <path d="M62 72 Q72 74 78 72 M58 82 Q70 84 74 82" fill="none" stroke="#fce7f3" stroke-width="3" stroke-linecap="round"/>
    <!-- Friendly sparkling eye -->
    <circle cx="64" cy="44" r="5" fill="#2d134d"/>
    <circle cx="65.6" cy="42.4" r="1.8" fill="#fff"/>
    <ellipse cx="56" cy="52" rx="4.5" ry="3" fill="#ff4d9e" opacity="0.6"/>
    <!-- Rising bubbles -->
    <circle cx="96" cy="34" r="6" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.5"/>
    <circle cx="88" cy="20" r="4" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2.2"/>
    <circle cx="24" cy="88" r="4.5" fill="#f3e8ff" stroke="#c084fc" stroke-width="2.2"/>
  </svg>`
};

// Voice recording manifest for Daddy's custom audio clips in `reading/audio/`.
const READING_VOICE = {
  audioBasePath: "audio/",
  availableClips: [
    "welcome", "guide_prompt", "guide_nudge_1", "guide_nudge_2", "guide_nudge_3", "chapter_done",
    "praise_1", "praise_2", "praise_3", "praise_4", "praise_5", "praise_6",
    "word_bat", "word_bag", "word_bed", "word_bun", "word_box", "word_cat", "word_cap",
    "word_can", "word_cup", "word_man", "word_mat", "word_mug", "word_mop", "word_fan",
    "word_pan", "word_pen", "word_pin", "word_pig", "word_dog", "word_hat", "word_rat",
    "word_net", "word_jam", "word_hut", "word_van", "word_hen", "word_sun", "word_leg"
  ],
  script: {
    welcome: "Hi Zahra! Welcome to your magical reading book! Let's play and read together!",
    guide_prompt: "Look at the picture! Tap the matching word!",
    guide_nudge: [
      "Ooh, good try! Look closely at the picture and try another word!",
      "You've got this, Zahra! Let's check the other words!",
      "Almost there! Listen to the picture and pick another word!"
    ],
    praise: [
      "Yay Zahra! You read it!",
      "Amazing job, superstar!",
      "Sparkle unicorn high five!",
      "Dragon power! You did it!",
      "Awesome reading, Zahra!",
      "Hooray! You found the word!"
    ],
    chapter_done: "Hooray Zahra! You filled your sticker bar! What a magical reader!",
    words: [
      "bat", "bag", "bed", "bun", "box", "cat", "cap", "can", "cup", "man", "mat", "mug", "mop", "fan",
      "pan", "pen", "pin", "pig", "dog", "hat", "rat", "net", "jam", "hut", "van", "hen", "sun", "leg"
    ]
  }
};
