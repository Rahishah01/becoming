import { VILLAGE_END, VILLAGE_START } from '../utils/mapGeometry';

interface VillageSceneryProps {
  year: number;
  nextYear: number;
  nextYearLocked: boolean;
  onStartClick: () => void;
  onPortalClick: () => void;
}

/**
 * Illustrated twilight enchanted village SVG backdrop featuring a firefly creek,
 * layered pine and leafy trees, timber bridges, wooden rowboat, cozy Start Hut,
 * and Next-Year Gatehouse Portal — harmonized in the becoming. color palette.
 */
export function VillageScenery({
  year,
  nextYear,
  nextYearLocked,
  onStartClick,
  onPortalClick,
}: VillageSceneryProps) {
  const portalColor = nextYearLocked ? '#8277FF' : '#C8F277';

  return (
    <g>
      <defs>
        <linearGradient id="river-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#123142" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#184757" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#122B3B" stopOpacity="0.94" />
        </linearGradient>

        <radialGradient id="hut-glow" cx="50%" cy="62%" r="55%">
          <stop offset="0%" stopColor="#F4B860" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#F4B860" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#F4B860" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="portal-aura" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={portalColor} stopOpacity="0.42" />
          <stop offset="55%" stopColor={portalColor} stopOpacity="0.12" />
          <stop offset="100%" stopColor={portalColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft mossy terrain clearings */}
      <ellipse cx="265" cy="545" rx="215" ry="125" fill="#172A36" opacity="0.55" />
      <ellipse cx="620" cy="465" rx="235" ry="145" fill="#152B36" opacity="0.5" />
      <ellipse cx="895" cy="285" rx="220" ry="145" fill="#162939" opacity="0.55" />
      <ellipse cx="485" cy="260" rx="180" ry="115" fill="#1A2440" opacity="0.42" />

      {/* Winding enchanted river flowing seamlessly from far upper-left past bottom edge */}
      <path
        d="M -380 185 C -160 150, 110 190, 295 145 C 345 135, 355 205, 385 235 C 470 320, 420 405, 520 445 C 630 488, 690 420, 745 505 C 795 585, 760 660, 810 890 L 950 890 C 905 660, 880 545, 815 450 C 745 348, 610 385, 555 315 C 495 238, 495 120, 340 90 C 160 55, -120 115, -380 88 Z"
        fill="url(#river-grad)"
      />
      {/* River shoreline shimmer highlights */}
      <path
        d="M -20 158 C 148 182, 292 140, 380 230 C 466 315, 418 400, 518 440 C 626 482, 686 416, 742 500"
        fill="none"
        stroke="#6EE1CD"
        strokeOpacity="0.24"
        strokeWidth="2.5"
      />
      <path
        d="M 810 456 C 742 355, 612 390, 558 320 C 498 242, 498 126, 344 96"
        fill="none"
        stroke="#6EE1CD"
        strokeOpacity="0.18"
        strokeWidth="2"
      />
      {/* Gentle animated water ripples */}
      <g fill="none" stroke="#6EE1CD" strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round">
        <path d="M 155 135 Q 195 127, 235 135" className="route-flow" />
        <path d="M 412 276 Q 445 292, 466 318" className="route-flow" />
        <path d="M 606 418 Q 648 412, 688 424" className="route-flow" />
        <path d="M 762 560 Q 798 552, 832 565" className="route-flow" />
        <path d="M 805 648 Q 842 640, 878 652" className="route-flow" />
      </g>

      {/* Wooden dock & moored rowboat near the river bend (nod to Image 1) */}
      <g transform="translate(465, 368) rotate(-18)">
        <rect x="-26" y="-8" width="48" height="18" rx="2" fill="#3D3138" stroke="#665359" strokeWidth="1.2" />
        <line x1="-14" y1="-8" x2="-14" y2="10" stroke="#241C21" strokeWidth="1.2" />
        <line x1="-2" y1="-8" x2="-2" y2="10" stroke="#241C21" strokeWidth="1.2" />
        <line x1="10" y1="-8" x2="10" y2="10" stroke="#241C21" strokeWidth="1.2" />
        {/* Tiny lantern on dock post */}
        <circle cx="-22" cy="8" r="2.5" fill="#F4B860" />
        <circle cx="-22" cy="8" r="9" fill="#F4B860" opacity="0.26" />
      </g>
      <g transform="translate(508, 392) rotate(32)">
        <ellipse cx="0" cy="0" rx="20" ry="7.5" fill="#322831" stroke="#6D585E" strokeWidth="1.3" />
        <ellipse cx="0" cy="0" rx="13" ry="4.5" fill="#1F1922" />
        <line x1="-5" y1="-5" x2="-5" y2="5" stroke="#5E4B52" strokeWidth="1.5" />
        <line x1="4" y1="-5" x2="4" y2="5" stroke="#5E4B52" strokeWidth="1.5" />
        <circle cx="15" cy="0" r="2.2" fill="#F4B860" />
        <circle cx="15" cy="0" r="7" fill="#F4B860" opacity="0.25" />
      </g>

      {/* Arched timber/stone bridge 1 (upper center crossing) */}
      <g transform="translate(510, 232) rotate(-24)">
        <rect x="-34" y="-11" width="68" height="22" rx="4" fill="#3A2F3A" stroke="#75616D" strokeWidth="1.5" />
        <line x1="-32" y1="-8" x2="32" y2="-8" stroke="#9B8694" strokeWidth="1.2" opacity="0.6" />
        <line x1="-32" y1="8" x2="32" y2="8" stroke="#9B8694" strokeWidth="1.2" opacity="0.6" />
        {[-22, -8, 8, 22].map((px) => (
          <line key={px} x1={px} y1="-11" x2={px} y2="11" stroke="#241D26" strokeWidth="1.2" />
        ))}
      </g>

      {/* Arched stone bridge 2 (lower crossing near Travel) */}
      <g transform="translate(715, 456) rotate(-14)">
        <rect x="-38" y="-13" width="76" height="26" rx="5" fill="#353142" stroke="#72718C" strokeWidth="1.5" />
        <line x1="-36" y1="-9" x2="36" y2="-9" stroke="#A6A6C2" strokeWidth="1.3" opacity="0.55" />
        <line x1="-36" y1="9" x2="36" y2="9" stroke="#A6A6C2" strokeWidth="1.3" opacity="0.55" />
        {[-24, -8, 8, 24].map((px) => (
          <line key={px} x1={px} y1="-12" x2={px} y2="12" stroke="#1E1C28" strokeWidth="1.2" />
        ))}
      </g>

      {/* Winding village dirt/stone footpath leading from Start Hut -> landmarks -> Portal */}
      <path
        d={`M ${VILLAGE_START.x + 28} ${VILLAGE_START.y - 12} Q 190 582, 262 548 T 382 484 Q 470 510, 568 488 Q 655 462, 728 412 Q 818 378, 892 338 Q 928 260, 926 178 Q 992 140, ${VILLAGE_END.x - 28} ${VILLAGE_END.y + 8}`}
        fill="none"
        stroke="#2C354C"
        strokeWidth="22"
        strokeLinecap="round"
        opacity="0.58"
      />
      <path
        d={`M ${VILLAGE_START.x + 28} ${VILLAGE_START.y - 12} Q 190 582, 262 548 T 382 484 Q 470 510, 568 488 Q 655 462, 728 412 Q 818 378, 892 338 Q 928 260, 926 178 Q 992 140, ${VILLAGE_END.x - 28} ${VILLAGE_END.y + 8}`}
        fill="none"
        stroke="#F8F7F3"
        strokeOpacity="0.14"
        strokeWidth="1.8"
        strokeDasharray="6 10"
        strokeLinecap="round"
      />
      {/* Upper canopy trail branch */}
      <path
        d="M 258 396 Q 350 355, 446 326 Q 515 280, 584 246 Q 665 232, 736 224 Q 832 200, 926 178"
        fill="none"
        stroke="#2A3248"
        strokeWidth="16"
        strokeLinecap="round"
        opacity="0.48"
      />

      {/* Watermill roof & subtle wheel silhouette near Career ridge (nod to Image 1) */}
      <g transform="translate(972, 344)">
        <rect x="-26" y="-14" width="52" height="32" rx="3" fill="#232B3E" stroke="#4D5A78" strokeWidth="1.3" />
        <path d="M -31 -12 L 0 -30 L 31 -12 Z" fill="#2F3750" stroke="#5A6685" strokeWidth="1.2" />
        <rect x="-6" y="-2" width="12" height="14" rx="2" fill="#F4B860" opacity="0.72" />
        <circle cx="-32" cy="6" r="11" fill="none" stroke="#6E6570" strokeWidth="3" strokeDasharray="4 4" />
      </g>

      {/* Lush Twilight Village Tree Groves (replacing mushrooms) */}
      {[
        { x: 185, y: 292, s: 1.08, kind: 'pine' as const },
        { x: 658, y: 152, s: 0.94, kind: 'leafy' as const },
        { x: 842, y: 515, s: 1.05, kind: 'pine' as const },
        { x: 1035, y: 492, s: 1.16, kind: 'leafy' as const },
        { x: 356, y: 616, s: 0.86, kind: 'pine' as const },
        { x: 642, y: 594, s: 0.92, kind: 'leafy' as const },
        { x: 1012, y: 238, s: 0.82, kind: 'pine' as const },
      ].map((t, idx) => (
        <g key={`tree-${idx}`} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
          {/* Ground shadow */}
          <ellipse cx="0" cy="18" rx="22" ry="7" fill="#070B14" opacity="0.55" />
          {/* Trunk */}
          <rect x="-3.5" y="0" width="7" height="18" rx="2" fill="#322838" />
          {t.kind === 'pine' ? (
            <>
              <path
                d="M -22 4 L 0 -22 L 22 4 Z"
                fill="#11313D"
                stroke="#6EE1CD"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
              <path
                d="M -17 -10 L 0 -36 L 17 -10 Z"
                fill="#153E4A"
                stroke="#6EE1CD"
                strokeOpacity="0.26"
                strokeWidth="1"
              />
              <path
                d="M -12 -24 L 0 -46 L 12 -24 Z"
                fill="#1C4E59"
                stroke="#C8F277"
                strokeOpacity="0.24"
                strokeWidth="1"
              />
            </>
          ) : (
            <>
              <circle cx="-11" cy="-8" r="14" fill="#132D3F" />
              <circle cx="12" cy="-7" r="13" fill="#163649" />
              <circle
                cx="0"
                cy="-18"
                r="17"
                fill="#1B4154"
                stroke="#6EE1CD"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              {/* Soft moonlight rim highlight */}
              <path
                d="M -12 -28 A 14 14 0 0 1 8 -30"
                fill="none"
                stroke="#C8F277"
                strokeOpacity="0.28"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </>
          )}
        </g>
      ))}

      {/* Layered dark forest canopy silhouettes framing edges & wide side wings */}
      <g>
        {/* Top-left canopy */}
        <circle cx="38" cy="36" r="78" fill="#0C1C29" opacity="0.92" />
        <circle cx="122" cy="18" r="62" fill="#102533" opacity="0.88" />
        <circle cx="16" cy="128" r="56" fill="#0E202E" opacity="0.85" />
        {/* Bottom-right canopy */}
        <circle cx="1165" cy="680" r="92" fill="#0C1B28" opacity="0.94" />
        <circle cx="1075" cy="705" r="74" fill="#112735" opacity="0.88" />
        <circle cx="1182" cy="565" r="64" fill="#0E2130" opacity="0.86" />
        {/* Top-center ridge */}
        <circle cx="520" cy="-14" r="68" fill="#0F1F2E" opacity="0.82" />
        <circle cx="820" cy="-10" r="76" fill="#122336" opacity="0.82" />
        {/* Left mid trees */}
        <circle cx="36" cy="332" r="54" fill="#0F2331" opacity="0.86" />
        <circle cx="58" cy="390" r="42" fill="#142C3B" opacity="0.78" />
        {/* Bottom-left frame behind hut */}
        <circle cx="18" cy="660" r="72" fill="#0D1F2C" opacity="0.92" />
        <circle cx="186" cy="706" r="56" fill="#112734" opacity="0.84" />
        {/* Right mid pines */}
        <circle cx="1142" cy="286" r="58" fill="#112536" opacity="0.86" />
        <circle cx="1178" cy="356" r="46" fill="#142B3E" opacity="0.8" />
        {/* Wide-screen flanking forest wings (zero dead space on ultrawide monitors) */}
        <circle cx="-110" cy="48" r="118" fill="#0C1B29" opacity="0.88" />
        <circle cx="-165" cy="275" r="105" fill="#0F2230" opacity="0.84" />
        <circle cx="-135" cy="495" r="112" fill="#0D1F2E" opacity="0.88" />
        <circle cx="-85" cy="685" r="126" fill="#0C1B28" opacity="0.9" />
        <circle cx="1310" cy="80" r="116" fill="#0D1E2E" opacity="0.86" />
        <circle cx="1355" cy="310" r="112" fill="#102435" opacity="0.84" />
        <circle cx="1325" cy="545" r="122" fill="#0E2030" opacity="0.88" />
        <circle cx="1290" cy="705" r="118" fill="#0C1B28" opacity="0.92" />
      </g>

      {/* Subtle warm footpath lanterns */}
      {[
        [192, 576],
        [324, 514],
        [648, 456],
        [814, 378],
        [916, 256],
        [1005, 152],
      ].map(([lx, ly], i) => (
        <g key={`lan-${i}`}>
          <circle cx={lx} cy={ly} r="10" fill="#F4B860" opacity="0.16" />
          <circle cx={lx} cy={ly} r="2.6" fill="#F4B860" opacity="0.88" />
        </g>
      ))}

      {/* START POINT — Cute Little Cozy Hut in Bottom-Left Corner */}
      <g
        data-node-interactive="true"
        transform={`translate(${VILLAGE_START.x}, ${VILLAGE_START.y})`}
        role="button"
        tabIndex={0}
        aria-label={`Start hut — Beginning of your ${year} journey`}
        className="cursor-pointer focus:outline-none"
        onClick={(e) => {
          e.stopPropagation();
          onStartClick();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onStartClick();
          }
        }}
      >
        {/* Warm aura around cottage */}
        <circle cx="0" cy="-6" r="76" fill="url(#hut-glow)" />
        {/* Stepping stones leaving porch */}
        <ellipse cx="42" cy="14" rx="7" ry="4" fill="#59647F" opacity="0.55" />
        <ellipse cx="62" cy="6" rx="6" ry="3.5" fill="#59647F" opacity="0.45" />
        {/* Soft ground shadow */}
        <ellipse cx="0" cy="24" rx="46" ry="12" fill="#070B14" opacity="0.65" />
        {/* Timber hut base */}
        <rect x="-32" y="-12" width="64" height="36" rx="6" fill="#32283A" stroke="#7D6C8A" strokeWidth="1.6" />
        {/* Chimney + gentle curl of smoke */}
        <rect x="16" y="-44" width="11" height="22" rx="2" fill="#463A4E" stroke="#776882" strokeWidth="1.2" />
        <path d="M 21 -48 C 16 -56, 28 -61, 22 -70" fill="none" stroke="#F8F7F3" strokeOpacity="0.28" strokeWidth="2.4" strokeLinecap="round" />
        {/* Curved cozy roof */}
        <path
          d="M -44 -8 Q -28 -44, 0 -46 Q 28 -44, 44 -8 Q 0 2, -44 -8 Z"
          fill="#4A365F"
          stroke="#F4B860"
          strokeOpacity="0.6"
          strokeWidth="1.8"
        />
        {/* Shingle accents */}
        <path d="M -28 -22 Q 0 -17, 28 -22" fill="none" stroke="#8277FF" strokeOpacity="0.35" strokeWidth="1.4" />
        <path d="M -18 -33 Q 0 -29, 18 -33" fill="none" stroke="#8277FF" strokeOpacity="0.28" strokeWidth="1.2" />
        {/* Glowing arched front door */}
        <path d="M -9 24 L -9 6 A 9 9 0 0 1 9 6 L 9 24 Z" fill="#F4B860" />
        <path d="M -6 24 L -6 7 A 6 6 0 0 1 6 7 L 6 24 Z" fill="#FFF0C4" opacity="0.88" />
        {/* Cozy round side windows */}
        <circle cx="-20" cy="4" r="5" fill="#F4B860" stroke="#241B2B" strokeWidth="1.6" />
        <circle cx="20" cy="4" r="5" fill="#F4B860" stroke="#241B2B" strokeWidth="1.6" />
        {/* Porch lantern */}
        <circle cx="13" cy="8" r="2.2" fill="#FFF3CC" />
        {/* Labels */}
        <text
          y="46"
          textAnchor="middle"
          fill="#F4B860"
          fontSize="11"
          fontWeight="700"
          letterSpacing="2"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          style={{ textShadow: '0 2px 10px rgba(10,14,25,0.95)' }}
        >
          START
        </text>
        <text
          y="60"
          textAnchor="middle"
          fill="#98A2BC"
          fontSize="10.5"
          fontWeight="500"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          style={{ textShadow: '0 2px 8px rgba(10,14,25,0.95)' }}
        >
          Home · {year}
        </text>
      </g>

      {/* END POINT — Enchanted Next-Year Gatehouse Portal in Upper-Right Corner */}
      <g
        data-node-interactive="true"
        transform={`translate(${VILLAGE_END.x}, ${VILLAGE_END.y})`}
        role="button"
        tabIndex={0}
        aria-label={
          nextYearLocked
            ? `${nextYear} Portal — Locked until January 1, ${nextYear}`
            : `Enter ${nextYear} world`
        }
        className="cursor-pointer focus:outline-none"
        onClick={(e) => {
          e.stopPropagation();
          onPortalClick();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPortalClick();
          }
        }}
      >
        <circle cx="0" cy="0" r="78" fill="url(#portal-aura)" />
        {/* Ground stone pad */}
        <ellipse cx="0" cy="28" rx="46" ry="12" fill="#182034" stroke={portalColor} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Archway stone pillars */}
        <path
          d="M -30 28 L -30 -12 A 30 30 0 0 1 30 -12 L 30 28"
          fill="#12182B"
          stroke={portalColor}
          strokeWidth="3.2"
          strokeOpacity="0.9"
        />
        {/* Inner shimmering portal swirl */}
        <path
          d="M -21 26 L -21 -11 A 21 21 0 0 1 21 -11 L 21 26 Z"
          fill={portalColor}
          fillOpacity={nextYearLocked ? 0.14 : 0.28}
        />
        {/* Decorative gate roof finial */}
        <path
          d="M -40 -10 Q 0 -52, 40 -10"
          fill="none"
          stroke="#F8F7F3"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="0" cy="-37" r="3.5" fill={portalColor} />

        {/* Lock glyph or open arrow inside portal */}
        {nextYearLocked ? (
          <g transform="translate(0, 4)">
            <rect x="-8" y="-4" width="16" height="13" rx="3" fill={portalColor} opacity="0.92" />
            <path
              d="M -5 -4 L -5 -8 A 5 5 0 0 1 5 -8 L 5 -4"
              fill="none"
              stroke={portalColor}
              strokeWidth="2.4"
            />
            <circle cx="0" cy="2.5" r="1.8" fill="#101524" />
          </g>
        ) : (
          <g transform="translate(0, 2)">
            <path
              d="M -7 0 L 7 0 M 2 -5 L 7 0 L 2 5"
              fill="none"
              stroke="#C8F277"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Portal labels */}
        <text
          y="48"
          textAnchor="middle"
          fill={portalColor}
          fontSize="12"
          fontWeight="700"
          letterSpacing="1.8"
          fontFamily="Space Grotesk, system-ui, sans-serif"
          style={{ textShadow: '0 2px 10px rgba(10,14,25,0.95)' }}
        >
          {nextYear}
        </text>
        <text
          y="63"
          textAnchor="middle"
          fill="#98A2BC"
          fontSize="10.2"
          fontWeight="500"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          style={{ textShadow: '0 2px 8px rgba(10,14,25,0.95)' }}
        >
          {nextYearLocked ? `Unlocks Jan 1, ${nextYear}` : 'Enter next world →'}
        </text>
      </g>
    </g>
  );
}
