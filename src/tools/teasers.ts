import type { ToolId } from "./registry";

// Static teasers (PLAN-003 Q7): checked-in SVG line drawings, one per tool,
// carried over from the signed-off hi-fi sketch. No live canvases — motion
// in eleven cards would compete with the tools. Colors come from the app
// tokens via CSS classes; the gallery styles .tz/.tza/.tzd/.tzdash.
//   .tz     quiet stroke        .tza    accent stroke
//   .tzd    quiet dot (fill)    .tzdash dashed quiet stroke

const TEASERS: Record<ToolId, string> = {
  tTest: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 34 56 C 54 14 74 14 94 56" class="tz"/>
    <path d="M 72 56 C 92 20 112 20 132 56" class="tza"/>
  </svg>`,
  sampling: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <rect x="52" y="40" width="9" height="16" class="tzd" opacity="0.7"/>
    <rect x="64" y="32" width="9" height="24" class="tzd" opacity="0.7"/>
    <rect x="76" y="20" width="9" height="36" class="tzd" opacity="0.7"/>
    <rect x="88" y="30" width="9" height="26" class="tzd" opacity="0.7"/>
    <rect x="100" y="44" width="9" height="12" class="tzd" opacity="0.7"/>
  </svg>`,
  sampleCi: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <line x1="52" y1="20" x2="52" y2="42" class="tz"/>
    <line x1="68" y1="26" x2="68" y2="48" class="tz"/>
    <line x1="84" y1="16" x2="84" y2="38" class="tz"/>
    <line x1="100" y1="40" x2="100" y2="58" class="tza"/>
    <line x1="116" y1="22" x2="116" y2="44" class="tz"/>
    <line x1="40" y1="32" x2="130" y2="32" class="tzdash"/>
  </svg>`,
  matrixInverse: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 46 44 L 86 44 L 102 24 L 62 24 Z" class="tz"/>
    <path d="M 72 36 L 128 42 L 140 56 L 84 50 Z" class="tzdash"/>
  </svg>`,
  regression: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <circle cx="58" cy="44" r="2.5" class="tzd"/><circle cx="74" cy="36" r="2.5" class="tzd"/>
    <circle cx="88" cy="40" r="2.5" class="tzd"/><circle cx="102" cy="26" r="2.5" class="tzd"/>
    <circle cx="116" cy="30" r="2.5" class="tzd"/>
    <path d="M 44 50 L 128 18" class="tza"/>
    <path d="M 128 40 L 128 48 M 124 44 L 132 44" class="tz"/>
  </svg>`,
  pcaSandbox: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <circle cx="64" cy="42" r="2.5" class="tzd"/><circle cx="80" cy="34" r="2.5" class="tzd"/>
    <circle cx="98" cy="28" r="2.5" class="tzd"/><circle cx="110" cy="20" r="2.5" class="tzd"/>
    <path d="M 52 50 L 122 14" class="tza"/>
    <path d="M 76 20 L 96 44" class="tz"/>
    <path d="M 130 44 L 130 52 M 126 48 L 134 48" class="tz"/>
  </svg>`,
  logitSandbox: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 42 52 C 72 52 84 14 126 12" class="tz"/>
    <circle cx="50" cy="54" r="2.5" class="tzd"/><circle cx="62" cy="54" r="2.5" class="tzd"/>
    <circle cx="112" cy="12" r="2.5" class="tzd"/><circle cx="124" cy="12" r="2.5" class="tzd"/>
    <path d="M 134 42 L 134 50 M 130 46 L 138 46" class="tza"/>
  </svg>`,
  scatter3d: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <line x1="50" y1="54" x2="50" y2="12" class="tz"/>
    <line x1="50" y1="54" x2="120" y2="60" class="tz"/>
    <line x1="50" y1="54" x2="100" y2="30" class="tz"/>
    <circle cx="70" cy="30" r="2.5" class="tzd"/><circle cx="85" cy="40" r="2.5" class="tzd"/>
    <circle cx="95" cy="25" r="2.5" class="tzd"/><circle cx="105" cy="44" r="2.5" class="tzd"/>
    <circle cx="80" cy="20" r="2.5" class="tzd"/><circle cx="115" cy="35" r="2.5" class="tzd"/>
    <circle cx="62" cy="42" r="2.5" class="tzd"/><circle cx="125" cy="28" r="2.5" class="tzd"/>
  </svg>`,
  moderation3d: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 34 48 L 72 16 L 142 24 L 104 56 Z" class="tz"/>
    <path d="M 46 38 L 118 46" class="tzdash"/>
    <path d="M 60 26 L 130 34" class="tzdash"/>
    <path d="M 44 42 Q 86 24 130 32" class="tza"/>
  </svg>`,
  pca: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <circle cx="66" cy="40" r="2.5" class="tzd"/><circle cx="78" cy="34" r="2.5" class="tzd"/>
    <circle cx="90" cy="30" r="2.5" class="tzd"/><circle cx="102" cy="24" r="2.5" class="tzd"/>
    <circle cx="72" cy="28" r="2.5" class="tzd"/><circle cx="96" cy="38" r="2.5" class="tzd"/>
    <path d="M 48 50 L 122 14" class="tza"/>
    <path d="M 116 12 L 122 14 L 120 20" class="tza"/>
    <path d="M 74 22 L 94 44" class="tz"/>
  </svg>`,
  logit: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 40 54 C 70 54 84 12 128 10" class="tza"/>
    <circle cx="46" cy="56" r="2.5" class="tzd"/><circle cx="58" cy="56" r="2.5" class="tzd"/>
    <circle cx="68" cy="56" r="2.5" class="tzd"/>
    <circle cx="108" cy="10" r="2.5" class="tzd"/><circle cx="120" cy="10" r="2.5" class="tzd"/>
    <circle cx="132" cy="10" r="2.5" class="tzd"/>
  </svg>`,
};

/** The gallery teaser for a tool, as inline SVG markup. */
export function toolTeaser(id: ToolId): string {
  return TEASERS[id];
}
