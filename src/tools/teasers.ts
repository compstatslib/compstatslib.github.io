import type { ToolId } from "./registry";

// Static teasers (PLAN-003 Q7): checked-in SVG line drawings, one per tool.
// Each drawing is a stylized copy of what the tool really plots (verified
// against live output 2026-08-07). No live canvases — motion in eleven cards
// would compete with the tools. Colors come from the app tokens via CSS
// classes; the gallery styles them:
//   .tz     quiet stroke        .tza    accent stroke
//   .tzd    quiet dot (fill)    .tzdash dashed quiet stroke
//   .tzf    accent area fill    .tzda   accent bar/dot fill

const TEASERS: Record<ToolId, string> = {
  // Two bell curves — the null and the shifted alternative (dashed) — the
  // critical value, and the power region shaded under the alternative.
  tTest: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 84 57 L 84 29 C 88 21 92 16 96 16 C 110 16 110 57 138 57 Z" class="tzf"/>
    <path d="M 20 57 C 48 57 48 16 62 16 C 76 16 76 57 104 57" class="tz"/>
    <path d="M 54 57 C 82 57 82 16 96 16 C 110 16 110 57 138 57" class="tzdash"/>
    <path d="M 84 12 L 84 57" class="tz"/>
  </svg>`,
  // The histogram of collected sample statistics piling up into a bell.
  sampling: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 36 56 L 132 56" class="tz"/>
    <rect x="42" y="48" width="10" height="8" class="tzda"/>
    <rect x="54" y="40" width="10" height="16" class="tzda"/>
    <rect x="66" y="30" width="10" height="26" class="tzda"/>
    <rect x="78" y="24" width="10" height="32" class="tzda"/>
    <rect x="90" y="36" width="10" height="20" class="tzda"/>
    <rect x="102" y="44" width="10" height="12" class="tzda"/>
    <rect x="114" y="51" width="10" height="5" class="tzda"/>
  </svg>`,
  // Horizontal intervals around their sample means; one misses the
  // population-mean line.
  sampleCi: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 84 6 L 84 58" class="tz"/>
    <line x1="48" y1="12" x2="110" y2="12" class="tz"/>
    <line x1="62" y1="20" x2="124" y2="20" class="tz"/>
    <line x1="40" y1="28" x2="100" y2="28" class="tz"/>
    <line x1="92" y1="36" x2="140" y2="36" class="tza"/>
    <line x1="70" y1="44" x2="128" y2="44" class="tz"/>
    <line x1="52" y1="52" x2="112" y2="52" class="tz"/>
    <circle cx="79" cy="12" r="2" class="tzd"/><circle cx="93" cy="20" r="2" class="tzd"/>
    <circle cx="70" cy="28" r="2" class="tzd"/><circle cx="116" cy="36" r="2" class="tzda"/>
    <circle cx="99" cy="44" r="2" class="tzd"/><circle cx="82" cy="52" r="2" class="tzd"/>
  </svg>`,
  // Two column vectors from the origin span a parallelogram; the inverse
  // spans a small mirrored one.
  matrixInverse: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 64 48 L 84 18 L 128 4 L 108 34 Z" class="tzf"/>
    <path d="M 64 48 L 84 18 L 128 4 L 108 34 Z" class="tz"/>
    <path d="M 79 21 L 84 18 L 85 24" class="tz"/>
    <path d="M 101 33 L 108 34 L 103 39" class="tz"/>
    <path d="M 64 48 L 48 58 L 34 48 L 50 38 Z" class="tzdash"/>
  </svg>`,
  // Points, the fitted line, and the dotted crosshair through the means.
  regression: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 40 34 L 136 34" class="tzdash"/>
    <path d="M 88 12 L 88 56" class="tzdash"/>
    <path d="M 36 52 L 140 16" class="tza"/>
    <circle cx="44" cy="50" r="2.5" class="tzd"/><circle cx="58" cy="45" r="2.5" class="tzd"/>
    <circle cx="70" cy="44" r="2.5" class="tzd"/><circle cx="84" cy="37" r="2.5" class="tzd"/>
    <circle cx="98" cy="28" r="2.5" class="tzd"/><circle cx="112" cy="29" r="2.5" class="tzd"/>
    <circle cx="128" cy="18" r="2.5" class="tzd"/>
  </svg>`,
  // A point cloud inside the wireframe axis box, hidden edges dashed.
  scatter3d: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 68 8 L 132 8 L 132 44 L 68 44 Z" class="tzdash"/>
    <path d="M 50 16 L 114 16 L 114 52 L 50 52 Z" class="tz"/>
    <path d="M 50 16 L 68 8 M 114 16 L 132 8 M 114 52 L 132 44 M 50 52 L 68 44" class="tz"/>
    <circle cx="62" cy="44" r="2.5" class="tzd"/><circle cx="72" cy="38" r="2.5" class="tzd"/>
    <circle cx="80" cy="42" r="2.5" class="tzd"/><circle cx="86" cy="30" r="2.5" class="tzd"/>
    <circle cx="94" cy="34" r="2.5" class="tzd"/><circle cx="100" cy="22" r="2.5" class="tzd"/>
    <circle cx="108" cy="28" r="2.5" class="tzd"/><circle cx="116" cy="18" r="2.5" class="tzd"/>
    <circle cx="124" cy="24" r="2.5" class="tzd"/>
  </svg>`,
  // A computed z = x*y saddle in its axis box (see the plan's teaser note):
  // straight ruling lines, the valley section sagging between the high
  // corners, and the hill section arching between the low ones.
  moderation3d: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 66.3 60 L 66.3 33.4 M 66.3 60 L 18 41.4 M 66.3 60 L 150 49.3 M 18 41.4 L 18 14.7 M 66.3 33.4 L 18 14.7 M 66.3 33.4 L 150 22.6 M 150 49.3 L 150 22.6 M 150 49.3 L 101.7 30.6 M 18 41.4 L 101.7 30.6 M 101.7 30.6 L 101.7 4 M 150 22.6 L 101.7 4 M 18 14.7 L 101.7 4" class="tzdash"/>
    <path d="M 66.3 33.4 L 18 41.4 L 101.7 4 L 150 49.3 Z" class="tzf"/>
    <path d="M 66.3 33.4 L 18 41.4 L 101.7 4 L 150 49.3 Z" class="tz"/>
    <path d="M 87.2 37.3 L 38.9 32 M 129.1 45.3 L 80.8 13.3 M 54.2 35.4 L 137.9 37.9 M 30.1 39.4 L 113.8 15.3" class="tzdash"/>
    <path d="M 18 41.4 L 29 38 L 40 35.3 L 51 33.4 L 62 32.2 L 73 31.7 L 84 32 L 95 33 L 106 34.8 L 117 37.3 L 128 40.5 L 139 44.5 L 150 49.3" class="tz"/>
    <path d="M 66.3 33.4 L 69.3 35 L 72.2 35.9 L 75.2 36 L 78.1 35.4 L 81.1 34.1 L 84 32 L 86.9 29.2 L 89.9 25.6 L 92.8 21.3 L 95.8 16.3 L 98.7 10.5 L 101.7 4" class="tza"/>
  </svg>`,
  // Same picture as the sandbox, on your own columns: components anchored
  // on the mean of a denser cloud.
  pca: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <circle cx="56" cy="44" r="2.5" class="tzd"/><circle cx="64" cy="50" r="2.5" class="tzd"/>
    <circle cx="68" cy="36" r="2.5" class="tzd"/><circle cx="76" cy="42" r="2.5" class="tzd"/>
    <circle cx="80" cy="26" r="2.5" class="tzd"/><circle cx="88" cy="38" r="2.5" class="tzd"/>
    <circle cx="94" cy="24" r="2.5" class="tzd"/><circle cx="102" cy="30" r="2.5" class="tzd"/>
    <circle cx="110" cy="18" r="2.5" class="tzd"/><circle cx="114" cy="28" r="2.5" class="tzd"/>
    <path d="M 48 52 L 122 15" class="tza"/>
    <path d="M 116 14 L 122 15 L 119 21" class="tza"/>
    <path d="M 72 18 L 96 50" class="tzdash"/>
  </svg>`,
  // The fitted probability curve between the rails, with the 0.5 line.
  logit: `<svg viewBox="0 0 168 64" aria-hidden="true">
    <path d="M 30 33 L 138 33" class="tzdash"/>
    <path d="M 34 55 C 68 55 84 11 134 11" class="tza"/>
    <circle cx="40" cy="56" r="2.5" class="tzd"/><circle cx="50" cy="56" r="2.5" class="tzd"/>
    <circle cx="60" cy="56" r="2.5" class="tzd"/><circle cx="72" cy="56" r="2.5" class="tzd"/>
    <circle cx="86" cy="56" r="2.5" class="tzd"/>
    <circle cx="82" cy="10" r="2.5" class="tzd"/><circle cx="96" cy="10" r="2.5" class="tzd"/>
    <circle cx="108" cy="10" r="2.5" class="tzd"/><circle cx="120" cy="10" r="2.5" class="tzd"/>
    <circle cx="130" cy="10" r="2.5" class="tzd"/>
  </svg>`,
};

/** The gallery teaser for a tool, as inline SVG markup. */
export function toolTeaser(id: ToolId): string {
  return TEASERS[id];
}
