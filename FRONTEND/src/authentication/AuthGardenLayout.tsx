import React from "react";
import { BookOpen } from "lucide-react";

interface AuthGardenLayoutProps {
  subtitle: string;
  heading: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

interface FlowerClusterProps {
  x: number;
  y: number;
  scale?: number;
  variant?: "pink" | "lavender" | "lilac" | "cream";
  swayClass?: string;
}

const FLOWER_PALETTE = {
  pink: { petal: "#F3BCC8", inner: "#E49AB0", center: "#F6DF96" },
  lavender: { petal: "#D7C9EE", inner: "#B9A4DF", center: "#F7E6A4" },
  lilac: { petal: "#E4D7F5", inner: "#C8B6E2", center: "#F5DC93" },
  cream: { petal: "#FFFDF6", inner: "#EFE4CC", center: "#EAB676" },
} as const;

const FlowerBloom: React.FC<FlowerClusterProps> = ({
  x,
  y,
  scale = 1,
  variant = "pink",
  swayClass = "bloom-sway",
}) => {
  const c = FLOWER_PALETTE[variant];
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <g className={swayClass}>
        <path
          d="M0,0 Q-2,-12 1,-24"
          stroke="#5A8C7E"
          strokeWidth="2.1"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M0,-8 Q-9,-13 -11,-8 Q-7,-4 0,-7 Z"
          fill="#85B3A3"
        />
        <path
          d="M0,-12 Q9,-17 11,-12 Q7,-8 0,-11 Z"
          fill="#75A595"
        />
        <g transform="translate(1, -25)">
          <ellipse cx="0" cy="-6" rx="4.2" ry="6.2" fill={c.petal} />
          <ellipse
            cx="5.8"
            cy="-1.8"
            rx="4.2"
            ry="6.2"
            transform="rotate(72)"
            fill={c.petal}
          />
          <ellipse
            cx="3.6"
            cy="5"
            rx="4.2"
            ry="6.2"
            transform="rotate(144)"
            fill={c.inner}
          />
          <ellipse
            cx="-3.6"
            cy="5"
            rx="4.2"
            ry="6.2"
            transform="rotate(216)"
            fill={c.inner}
          />
          <ellipse
            cx="-5.8"
            cy="-1.8"
            rx="4.2"
            ry="6.2"
            transform="rotate(288)"
            fill={c.petal}
          />
          <circle cx="0" cy="0" r="3.4" fill={c.center} />
        </g>
      </g>
    </g>
  );
};

export const AuthGardenLayout: React.FC<AuthGardenLayoutProps> = ({
  subtitle,
  heading,
  description,
  children,
  footer,
}) => {
  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10 bg-gradient-to-b from-[#BEE1F5] via-[#DFF1FA] to-[#A8CBBE]">
      {/* Illustrated School Garden Landscape */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none fixed inset-0 h-full w-full select-none"
      >
        <defs>
          <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B6DCF2" />
            <stop offset="52%" stopColor="#D8EEF9" />
            <stop offset="86%" stopColor="#EFF6F0" />
            <stop offset="100%" stopColor="#F5F3E6" />
          </linearGradient>

          <radialGradient id="morning-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF7DF" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#FFF5D6" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFF5D6" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="far-hill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C1DDD1" />
            <stop offset="100%" stopColor="#A8CBBE" />
          </linearGradient>

          <linearGradient id="mid-meadow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A8CBBE" />
            <stop offset="48%" stopColor="#89B5A8" />
            <stop offset="100%" stopColor="#5D968B" />
          </linearGradient>

          <linearGradient id="foreground-grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6AA196" />
            <stop offset="55%" stopColor="#578E83" />
            <stop offset="100%" stopColor="#46776E" />
          </linearGradient>

          <linearGradient id="garden-path" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F0E4D0" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#DFCEB4" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* 1. Sky Atmosphere */}
        <rect width="1440" height="900" fill="url(#garden-sky)" />
        <circle cx="1140" cy="170" r="210" fill="url(#morning-sun)" />

        {/* Subtle Soft Clouds */}
        <g className="bloom-cloud-slow" opacity="0.82">
          <path
            d="M150,150 Q175,112 220,122 Q255,90 305,115 Q345,108 365,140 Q395,148 385,170 L140,170 Q125,155 150,150 Z"
            fill="#FFFFFF"
          />
          <path
            d="M940,115 Q965,86 1005,94 Q1035,66 1080,88 Q1120,84 1135,112 Q1158,118 1150,136 L930,136 Q918,122 940,115 Z"
            fill="#FFFFFF"
            opacity="0.85"
          />
        </g>
        <g className="bloom-cloud-slower" opacity="0.7">
          <path
            d="M520,96 Q545,68 585,78 Q618,56 660,78 Q695,74 712,98 Q730,104 722,120 L512,120 Q500,106 520,96 Z"
            fill="#FFFFFF"
          />
          <path
            d="M1220,210 Q1242,186 1278,195 Q1306,174 1344,193 Q1374,190 1388,212 L1212,212 Z"
            fill="#FFFFFF"
            opacity="0.75"
          />
        </g>

        {/* Distant Soft Hills & Foliage Silhouette */}
        <path
          d="M0,520 Q340,455 720,492 Q1100,442 1440,502 L1440,680 L0,680 Z"
          fill="url(#far-hill)"
          opacity="0.78"
        />

        {/* Framing Distant Schoolyard Trees */}
        <g opacity="0.85">
          <rect x="132" y="420" width="14" height="110" rx="5" fill="#9A8978" />
          <circle cx="139" cy="390" r="56" fill="#9AC2B3" />
          <circle cx="105" cy="415" r="40" fill="#A8CBBE" />
          <circle cx="174" cy="418" r="38" fill="#8FB8A9" />

          <rect x="1280" y="405" width="16" height="125" rx="6" fill="#9A8978" />
          <circle cx="1288" cy="370" r="62" fill="#95BEAF" />
          <circle cx="1245" cy="398" r="44" fill="#A8CBBE" />
          <circle cx="1332" cy="402" r="44" fill="#89B3A4" />
        </g>

        {/* 2. Background School Building (positioned behind upper-central garden, warm & tasteful) */}
        <g transform="translate(290, 265)" opacity="0.93">
          {/* Left & Right Wings */}
          <rect
            x="40"
            y="112"
            width="235"
            height="136"
            rx="4"
            fill="#F9EEDB"
            stroke="#DFCBB0"
            strokeWidth="2"
          />
          <polygon points="28,116 158,64 282,116" fill="#E3BCA8" />

          <rect
            x="585"
            y="112"
            width="235"
            height="136"
            rx="4"
            fill="#F9EEDB"
            stroke="#DFCBB0"
            strokeWidth="2"
          />
          <polygon points="578,116 702,64 832,116" fill="#E3BCA8" />

          {/* Main Central School Hall */}
          <rect
            x="255"
            y="78"
            width="350"
            height="174"
            rx="5"
            fill="#FDF5E7"
            stroke="#DEC9AD"
            strokeWidth="2"
          />
          <polygon points="240,82 430,18 620,82" fill="#DCAE9A" />

          {/* Clock Gable */}
          <polygon
            points="375,82 430,26 485,82"
            fill="#FAF0DD"
            stroke="#DEC9AD"
            strokeWidth="2"
          />
          <circle
            cx="430"
            cy="58"
            r="16"
            fill="#FFFDF8"
            stroke="#7B939D"
            strokeWidth="2"
          />
          <path
            d="M430,58 L430,48 M430,58 L437,61"
            stroke="#5F7680"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Welcoming School Entrance */}
          <path
            d="M398,252 L398,176 Q430,152 462,176 L462,252 Z"
            fill="#C79E7B"
            stroke="#A57E5F"
            strokeWidth="2"
          />
          <path
            d="M406,252 L406,182 Q430,164 454,182 L454,252 Z"
            fill="#D4AE8D"
          />
          <line x1="430" y1="168" x2="430" y2="252" stroke="#A57E5F" strokeWidth="1.8" />
          <rect x="386" y="248" width="88" height="10" rx="2" fill="#E6DAC6" />

          {/* Arched & Sash School Windows */}
          {[76, 134, 192, 626, 684, 742].map((wx) => (
            <g key={`wing-${wx}`}>
              <rect
                x={wx}
                y="142"
                width="34"
                height="48"
                rx="14"
                fill="#FFF8DF"
                stroke="#8EA6B2"
                strokeWidth="2"
              />
              <line x1={wx + 17} y1="142" x2={wx + 17} y2="190" stroke="#A9BDC7" strokeWidth="1.3" />
              <line x1={wx} y1="166" x2={wx + 34} y2="166" stroke="#A9BDC7" strokeWidth="1.3" />
            </g>
          ))}

          {[288, 342, 484, 538].map((wx) => (
            <g key={`main-${wx}`}>
              <rect
                x={wx}
                y="108"
                width="34"
                height="46"
                rx="14"
                fill="#FFF8DF"
                stroke="#8EA6B2"
                strokeWidth="2"
              />
              <line x1={wx + 17} y1="108" x2={wx + 17} y2="154" stroke="#A9BDC7" strokeWidth="1.3" />
              <line x1={wx} y1="131" x2={wx + 34} y2="131" stroke="#A9BDC7" strokeWidth="1.3" />
              <rect
                x={wx}
                y="174"
                width="34"
                height="46"
                rx="4"
                fill="#FFF8DF"
                stroke="#8EA6B2"
                strokeWidth="2"
              />
              <line x1={wx + 17} y1="174" x2={wx + 17} y2="220" stroke="#A9BDC7" strokeWidth="1.3" />
              <line x1={wx} y1="197" x2={wx + 34} y2="197" stroke="#A9BDC7" strokeWidth="1.3" />
            </g>
          ))}
        </g>

        {/* 3. Layered Garden & Grass */}
        {/* Sage Midground Lawn (#A8CBBE -> #5D968B) */}
        <path
          d="M0,515 Q260,488 550,514 Q920,545 1440,498 L1440,900 L0,900 Z"
          fill="url(#mid-meadow)"
        />

        {/* Winding Morning Garden Walkway */}
        <path
          d="M680,517 Q650,590 520,665 Q380,750 285,900 L440,900 Q540,755 660,665 Q755,595 758,519 Z"
          fill="url(#garden-path)"
        />

        {/* 4. Children Exploring & Playing Naturally in the Central Garden (Desktop/Tablet framing left & right of card) */}
        <g className="hidden sm:inline">
          {/* Child 1 (Left path): Girl in soft sky-blue tunic walking with open book */}
          <g transform="translate(225, 565)">
            <ellipse cx="0" cy="76" rx="18" ry="5" fill="#4B7B72" opacity="0.28" />
            {/* Legs */}
            <path d="M-5,44 L-8,72 M6,44 L10,72" stroke="#5A6772" strokeWidth="4.2" strokeLinecap="round" />
            {/* Skirt/Tunic */}
            <path d="M-12,18 L12,18 L16,46 L-16,46 Z" fill="#A5D2E8" />
            {/* Cardigan collar & torso */}
            <rect x="-11" y="4" width="22" height="22" rx="7" fill="#B9DEF0" />
            {/* Arms + Book */}
            <path d="M-11,10 Q-18,22 -6,26" stroke="#D89E78" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M11,10 Q16,21 6,25" stroke="#D89E78" strokeWidth="4" fill="none" strokeLinecap="round" />
            <rect x="-9" y="21" width="18" height="11" rx="2" fill="#FFFDF6" stroke="#CBB799" strokeWidth="1.2" />
            {/* Head & Hair */}
            <circle cx="0" cy="-10" r="10.5" fill="#E3B18C" />
            <path d="M-11,-12 Q-9,-24 2,-23 Q12,-21 11,-10 Q6,-16 -10,-12 Z" fill="#5D463B" />
            <circle cx="-11" cy="-9" r="4" fill="#5D463B" />
          </g>

          {/* Child 2 (Left meadow): Boy in buttercream sweater & slate trousers pointing at flower */}
          <g transform="translate(292, 578)">
            <ellipse cx="0" cy="68" rx="16" ry="4.5" fill="#4B7B72" opacity="0.25" />
            <path d="M-4,38 L-5,65 M6,38 L7,65" stroke="#5E7382" strokeWidth="4.4" strokeLinecap="round" />
            <rect x="-11" y="6" width="22" height="34" rx="7" fill="#F5DFAC" />
            <path d="M-10,12 Q-18,22 -13,30" stroke="#F5DFAC" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M10,12 Q22,16 25,24" stroke="#E9CF94" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="0" cy="-7" r="9.5" fill="#C98A63" />
            <path d="M-10,-9 Q-6,-20 4,-18 Q10,-15 9,-8 Z" fill="#3B2E2A" />
          </g>

          {/* Child 3 (Left-foreground near grass edge): Child kneeling inspecting lavender flowers */}
          <g transform="translate(362, 620)">
            <ellipse cx="0" cy="48" rx="20" ry="5" fill="#4B7B72" opacity="0.24" />
            <path d="M-12,26 Q-18,42 -4,44 L10,44" stroke="#6E8594" strokeWidth="5.2" fill="none" strokeLinecap="round" />
            <path d="M-10,6 Q-2,2 8,10 L10,32 L-12,30 Z" fill="#D5C6E8" />
            <path d="M7,13 Q17,22 20,30" stroke="#D89E78" strokeWidth="3.6" fill="none" strokeLinecap="round" />
            <circle cx="2" cy="-5" r="9" fill="#E8B998" />
            <path d="M-7,-7 Q0,-17 10,-12 Q12,-4 6,-2 Z" fill="#7D543D" />
          </g>

          {/* Child 4 (Right mid-ground): Child in dusty pink sweater holding backpack strap */}
          <g transform="translate(1118, 560)">
            <ellipse cx="0" cy="76" rx="17" ry="5" fill="#4B7B72" opacity="0.26" />
            <path d="M-5,42 L-7,72 M6,42 L9,72" stroke="#556B78" strokeWidth="4.4" strokeLinecap="round" />
            {/* Pastel Backpack */}
            <rect x="-14" y="10" width="9" height="24" rx="4" fill="#9DBFB2" />
            {/* Sweater */}
            <rect x="-11" y="6" width="22" height="36" rx="7" fill="#F0C0CB" />
            <path d="M10,12 Q18,22 14,32" stroke="#E4AEBB" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="0" cy="-7" r="9.8" fill="#B87652" />
            <path d="M-10,-8 Q-8,-20 3,-19 Q11,-17 10,-6 Z" fill="#2F2522" />
          </g>

          {/* Child 5 (Right garden): Child in sage overalls & cream shirt strolling toward friend */}
          <g transform="translate(1182, 574)">
            <ellipse cx="0" cy="70" rx="16" ry="4.5" fill="#4B7B72" opacity="0.24" />
            <path d="M-5,40 L-9,66 M6,40 L10,66" stroke="#628C82" strokeWidth="4.4" strokeLinecap="round" />
            <rect x="-11" y="6" width="22" height="20" rx="6" fill="#FFF7E6" />
            <rect x="-11" y="16" width="22" height="26" rx="5" fill="#82AEA0" />
            <path d="M-10,12 Q-18,19 -22,16" stroke="#E8B998" strokeWidth="3.8" fill="none" strokeLinecap="round" />
            <circle cx="0" cy="-7" r="9.5" fill="#E8B998" />
            <path d="M-9,-9 Q-5,-19 5,-18 Q10,-15 9,-8 Z" fill="#B97B4B" />
          </g>
        </g>

        {/* Subtle Botanical Bushes & Shrubs */}
        <g opacity="0.9">
          <ellipse cx="86" cy="610" rx="75" ry="44" fill="#8AB6A7" />
          <ellipse cx="145" cy="622" rx="58" ry="34" fill="#9BC3B5" />
          <ellipse cx="1340" cy="605" rx="82" ry="48" fill="#84B1A2" />
          <ellipse cx="1272" cy="622" rx="56" ry="34" fill="#9BC3B5" />
        </g>

        {/* 5. Lower Muted-Teal Meadow */}
        <path
          d="M0,670 Q320,636 720,664 Q1120,692 1440,644 L1440,900 L0,900 Z"
          fill="url(#foreground-grass)"
        />

        {/* Soft Grass Blades & Ground Leaves */}
        <g stroke="#4E8378" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.65">
          <path d="M90,820 Q84,798 94,782 M96,822 Q103,802 100,788" />
          <path d="M210,855 Q204,832 214,816 M218,857 Q225,836 222,820" />
          <path d="M460,860 Q454,840 462,826 M468,862 Q475,844 472,830" />
          <path d="M990,850 Q985,830 994,814 M1000,852 Q1008,832 1005,818" />
          <path d="M1260,842 Q1254,820 1264,804 M1270,844 Q1278,824 1275,810" />
        </g>

        {/* 6. Delicate Flowers Scattered Through Foreground & Distance */}
        {/* Distant meadow blossoms */}
        <FlowerBloom x={185} y={640} scale={0.72} variant="cream" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={245} y={662} scale={0.68} variant="lavender" />
        <FlowerBloom x={392} y={656} scale={0.7} variant="pink" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={1035} y={655} scale={0.72} variant="lilac" />
        <FlowerBloom x={1095} y={646} scale={0.68} variant="cream" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={1230} y={654} scale={0.74} variant="pink" />

        {/* Foreground meadow flowers (pink, lavender, lilac, cream) */}
        <FlowerBloom x={74} y={760} scale={1.15} variant="pink" />
        <FlowerBloom x={128} y={805} scale={1.0} variant="lavender" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={175} y={745} scale={0.9} variant="cream" />
        <FlowerBloom x={242} y={836} scale={1.2} variant="lilac" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={315} y={792} scale={0.95} variant="pink" />
        <FlowerBloom x={388} y={856} scale={1.12} variant="cream" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={486} y={818} scale={0.85} variant="lavender" />

        <FlowerBloom x={958} y={824} scale={0.88} variant="pink" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={1045} y={856} scale={1.14} variant="lavender" />
        <FlowerBloom x={1125} y={796} scale={1.02} variant="cream" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={1195} y={848} scale={1.2} variant="pink" />
        <FlowerBloom x={1278} y={778} scale={0.98} variant="lilac" swayClass="bloom-sway-delayed" />
        <FlowerBloom x={1352} y={828} scale={1.18} variant="cream" />
      </svg>

      {/* Cream Glassmorphism Foreground Auth Card */}
      <main className="relative z-10 w-full max-w-[440px]">
        <section
          aria-label="Authentication"
          className="bloom-glass-card rounded-3xl border border-white/85 shadow-[0_22px_50px_-14px_rgba(31,58,61,0.24)] p-6 sm:p-8 text-[#1F2937]"
        >
          <div className="flex items-center gap-3.5 mb-5">
            <div className="p-2.5 rounded-2xl bg-[#E8F3EE] text-[#286158] border border-[#A8CBBE]/70 shadow-sm shrink-0">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-wide text-[#143D44]">
                LEXI BLOOM
              </h1>
              <p className="text-xs font-medium text-[#4A6066]">{subtitle}</p>
            </div>
          </div>

          <h2 className="text-xl font-semibold text-[#18383E] mb-1.5">
            {heading}
          </h2>
          <p className="text-sm text-[#4B5B61] mb-6 leading-relaxed">
            {description}
          </p>

          {children}

          {footer && <div className="mt-6">{footer}</div>}
        </section>
      </main>
    </div>
  );
};
