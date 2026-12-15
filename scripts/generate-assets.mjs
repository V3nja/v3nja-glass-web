// Generates BILIONMAIL brand assets: SVG master logos, favicons, PWA icons,
// .ico and the Open Graph image. Run with `npm run assets`.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const fontsDir = join(root, 'scripts', 'fonts');
mkdirSync(pub, { recursive: true });
mkdirSync(fontsDir, { recursive: true });

// ---------------------------------------------------------------------------
// Fonts (copied out of the @expo-google-fonts packages so resvg can use them
// and the OG social image can be re-rendered without a browser)
// ---------------------------------------------------------------------------
const fontSources = {
  'Unbounded-700.ttf': 'node_modules/@expo-google-fonts/unbounded/700Bold/Unbounded_700Bold.ttf',
  'Unbounded-800.ttf': 'node_modules/@expo-google-fonts/unbounded/800ExtraBold/Unbounded_800ExtraBold.ttf',
  'Manrope-400.ttf': 'node_modules/@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf',
  'Manrope-700.ttf': 'node_modules/@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf',
  'JetBrainsMono-500.ttf': 'node_modules/@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf',
  'JetBrainsMono-700.ttf': 'node_modules/@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf',
};
for (const [name, src] of Object.entries(fontSources)) {
  const dest = join(fontsDir, name);
  (existsSync(dest) ? null : copyFileSync(join(root, src), dest));
}
const fontFiles = Object.keys(fontSources).map((n) => join(fontsDir, n));

// ---------------------------------------------------------------------------
// Shared SVG pieces
// ---------------------------------------------------------------------------
const BOLT_FEATHER = 'M13 2 L3 14 h7 l-1 8 L21 9 h-7 z';

/** The gradient glossy glass tile behind the mark (used by icon + hero). */
function tileDefs(id = 'bm') {
  return `
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#7C5CFF"/>
    <stop offset="0.52" stop-color="#5B3DF5"/>
    <stop offset="1" stop-color="#FF3D9A"/>
  </linearGradient>
  <radialGradient id="${id}-glow" cx="0.22" cy="0.12" r="0.85">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
    <stop offset="0.45" stop-color="#ffffff" stop-opacity="0.08"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="${id}-ember" cx="0.86" cy="0.9" r="0.62">
    <stop offset="0" stop-color="#FFB224" stop-opacity="0.65"/>
    <stop offset="1" stop-color="#FFB224" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-env" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/>
    <stop offset="0.6" stop-color="#F1ECFF"/>
    <stop offset="1" stop-color="#DCD2FF"/>
  </linearGradient>
  <linearGradient id="${id}-flap" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8B5CF6"/>
    <stop offset="0.55" stop-color="#6C47FF"/>
    <stop offset="1" stop-color="#4A2BD6"/>
  </linearGradient>
  <linearGradient id="${id}-bolt" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFE95C"/>
    <stop offset="0.55" stop-color="#FFB224"/>
    <stop offset="1" stop-color="#FF6A00"/>
  </linearGradient>
  <linearGradient id="${id}-hdr" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#FFFFFF"/>
    <stop offset="1" stop-color="#FFE3F1"/>
  </linearGradient>`;
}

/** The envelope + lightning mark, drawn in a 512×512 space. */
function mark(prefix = 'bm', { inner = false } = {}) {
  // Envelope box: 236×200 starting at (138, 152)
  const ex = 134;
  const ey = 158;
  const ew = 244;
  const eh = 196;
  const r = 34;
  return `
  <g>
    <!-- envelope body -->
    <g filter="url(#${prefix}-shadow)">
      <rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" rx="${r}" fill="url(#${prefix}-env)"/>
    </g>
    <!-- top flap -->
    <path d="M ${ex + 10} ${ey + 30} Q ${ex + 10} ${ey + 8} ${ex + 32} ${ey + 8}
             L ${ex + ew - 32} ${ey + 8} Q ${ex + ew - 10} ${ey + 8} ${ex + ew - 10} ${ey + 30}
             L ${ex + ew / 2 + 20} ${ey + 92} Q ${ex + ew / 2} ${ey + 108} ${ex + ew / 2 - 20} ${ey + 92} Z"
          fill="url(#${prefix}-flap)"/>
    <path d="M ${ex + 28} ${ey + 30} L ${ex + ew / 2 - 6} ${ey + 80}"
          stroke="#ffffff" stroke-opacity="0.35" stroke-width="7" stroke-linecap="round" fill="none"/>
    <!-- side folds -->
    <path d="M ${ex + 20} ${ey + eh - 14} L ${ex + 92} ${ey + eh - 74}"
          stroke="#6C47FF" stroke-opacity="0.16" stroke-width="12" stroke-linecap="round" fill="none"/>
    <path d="M ${ex + ew - 20} ${ey + eh - 14} L ${ex + ew - 92} ${ey + eh - 74}"
          stroke="#6C47FF" stroke-opacity="0.16" stroke-width="12" stroke-linecap="round" fill="none"/>
    <!-- lightning bolt -->
    <g transform="translate(256 262) scale(6.4) translate(-12 -12)">
      <path d="${BOLT_FEATHER}" fill="url(#${prefix}-bolt)" stroke="#ffffff" stroke-opacity="0.85" stroke-width="0.7" stroke-linejoin="round" filter="url(#${prefix}-boltshadow)"/>
    </g>
    ${
      inner
        ? ''
        : `<!-- sparkles -->
    <path d="M 92 104 l 7 19 l 19 7 l -19 7 l -7 19 l -7 -19 l -19 -7 l 19 -7 z" fill="#ffffff" fill-opacity="0.75"/>
    <path d="M 420 344 l 5 14 l 14 5 l -14 5 l -5 14 l -5 -14 l -14 -5 l 14 -5 z" fill="#ffffff" fill-opacity="0.65"/>
    <path d="M 404 96 l 4 10 l 10 4 l -10 4 l -4 10 l -4 -10 l -10 -4 l 10 -4 z" fill="#ffffff" fill-opacity="0.5"/>`
    }
  </g>`;
}

function markDefs(prefix = 'bm') {
  return `
  ${tileDefs(prefix)}
  <filter id="${prefix}-shadow" x="-30%" y="-30%" width="160%" height="170%">
    <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#1B0B4A" flood-opacity="0.42"/>
  </filter>
  <filter id="${prefix}-boltshadow" x="-60%" y="-60%" width="220%" height="220%">
    <feDropShadow dx="0" dy="0.45" stdDeviation="0.5" flood-color="#7A2E00" flood-opacity="0.45"/>
  </filter>`;
}

/** 512×512 rounded app icon. `maskable` draws a full-bleed version. */
function iconSvg({ maskable = false } = {}) {
  const p = 'bm';
  const tile = maskable
    ? `<rect x="0" y="0" width="512" height="512" fill="url(#${p}-bg)"/>
       <g transform="translate(256 256) scale(0.82) translate(-256 -256)">${mark(p, { inner: true })}</g>`
    : `<rect x="16" y="16" width="480" height="480" rx="116" fill="url(#${p}-bg)"/>
       <rect x="16" y="16" width="480" height="480" rx="116" fill="url(#${p}-glow)"/>
       <rect x="16" y="16" width="480" height="480" rx="116" fill="url(#${p}-ember)"/>
       <rect x="24" y="24" width="464" height="464" rx="108" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="6"/>
       <g transform="translate(256 256) scale(1.04) translate(-256 -258)">${mark(p, { inner: true })}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="BILIONMAIL">
  <defs>${markDefs(p)}</defs>
  ${tile}
</svg>`;
}

/** Wide logo lockup on a dark glass banner (press / README). */
function wordmarkSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 360" width="1240" height="360" role="img" aria-label="BILIONMAIL">
  <defs>
    ${markDefs('wm')}
    <linearGradient id="wm-panel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0C0A1F"/>
      <stop offset="0.6" stop-color="#170D38"/>
      <stop offset="1" stop-color="#2A0F3F"/>
    </linearGradient>
    <radialGradient id="wm-spark" cx="0.1" cy="0.1" r="0.7">
      <stop offset="0" stop-color="#7C5CFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#7C5CFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="8" y="8" width="1224" height="344" rx="56" fill="url(#wm-panel)"/>
  <rect x="8" y="8" width="1224" height="344" rx="56" fill="url(#wm-spark)"/>
  <rect x="12" y="12" width="1216" height="336" rx="52" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="3"/>
  <g transform="translate(64 64)">
    <rect x="0" y="0" width="232" height="232" rx="58" fill="url(#wm-bg)"/>
    <rect x="0" y="0" width="232" height="232" rx="58" fill="url(#wm-glow)"/>
    <rect x="0" y="0" width="232" height="232" rx="58" fill="url(#wm-ember)"/>
    <rect x="5" y="5" width="222" height="222" rx="53" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="3.5"/>
    <g transform="translate(116 117) scale(0.45) translate(-256 -258)">${mark('wm', { inner: true })}</g>
  </g>
  <text x="344" y="206" font-family="Unbounded" font-weight="800" font-size="96" letter-spacing="1" fill="#FFFFFF">BILION</text>
  <text x="346" y="290" font-family="Unbounded" font-weight="800" font-size="54" letter-spacing="16" fill="#B9A7FF">MAIL</text>
  <text x="350" y="120" font-family="Manrope" font-weight="700" font-size="17" letter-spacing="5" fill="#8FE3FF">TEMP MAIL · AUTO OTP</text>
</svg>`;
}

/** 1200×630 Open Graph / social card. */
function ogSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="BILIONMAIL — instant temp mail and auto OTP">
  <defs>
    ${markDefs('og')}
    <linearGradient id="og-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0C0A1F"/>
      <stop offset="0.55" stop-color="#140B33"/>
      <stop offset="1" stop-color="#2A0F3F"/>
    </linearGradient>
    <radialGradient id="og-v" cx="0.12" cy="0.1" r="0.75">
      <stop offset="0" stop-color="#7C5CFF" stop-opacity="0.62"/>
      <stop offset="1" stop-color="#7C5CFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="og-p" cx="0.94" cy="0.92" r="0.72">
      <stop offset="0" stop-color="#FF3D9A" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FF3D9A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="og-a" cx="0.82" cy="0.12" r="0.45">
      <stop offset="0" stop-color="#FFB224" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#FFB224" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="og-ink" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#D9CCFF"/>
    </linearGradient>
    <linearGradient id="og-accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#A78BFA"/>
      <stop offset="0.5" stop-color="#FF5CB4"/>
      <stop offset="1" stop-color="#FFB224"/>
    </linearGradient>
    <filter id="og-card" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="24" stdDeviation="26" flood-color="#04030C" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect width="1200" height="630" fill="url(#og-bg)"/>
  <rect width="1200" height="630" fill="url(#og-v)"/>
  <rect width="1200" height="630" fill="url(#og-p)"/>
  <rect width="1200" height="630" fill="url(#og-a)"/>

  <!-- glass cards -->
  <g opacity="0.95">
    <rect x="760" y="150" width="380" height="360" rx="36" fill="#ffffff" fill-opacity="0.07" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2" filter="url(#og-card)"/>
    <rect x="790" y="180" width="58" height="58" rx="18" fill="url(#og-card-none)" />
    <rect x="790" y="180" width="58" height="58" rx="18" fill="url(#og-bg)"/>
    <g transform="translate(819 209) scale(0.118) translate(-256 -258)">${mark('og', { inner: true })}</g>
    <rect x="864" y="186" width="180" height="14" rx="7" fill="#ffffff" fill-opacity="0.72"/>
    <rect x="864" y="210" width="112" height="10" rx="5" fill="#ffffff" fill-opacity="0.32"/>
    <rect x="790" y="264" width="320" height="1" fill="#ffffff" fill-opacity="0.16"/>
    <rect x="790" y="286" width="320" height="46" rx="14" fill="#7C5CFF" fill-opacity="0.35" stroke="#B9A7FF" stroke-opacity="0.4" stroke-width="1.5"/>
    <text x="812" y="317" font-family="JetBrains Mono" font-weight="700" font-size="24" fill="#FFFFFF">OTP 482913</text>
    <rect x="974" y="296" width="120" height="26" rx="13" fill="#34D399" fill-opacity="0.92"/>
    <text x="992" y="314" font-family="Manrope" font-weight="700" font-size="14" letter-spacing="1" fill="#052E1B">COPIED</text>
    <rect x="790" y="350" width="250" height="12" rx="6" fill="#ffffff" fill-opacity="0.42"/>
    <rect x="790" y="374" width="180" height="10" rx="5" fill="#ffffff" fill-opacity="0.22"/>
    <rect x="790" y="406" width="320" height="76" rx="16" fill="#FF3D9A" fill-opacity="0.16" stroke="#FF7BC4" stroke-opacity="0.4" stroke-width="1.5"/>
    <rect x="812" y="426" width="120" height="12" rx="6" fill="#ffffff" fill-opacity="0.6"/>
    <rect x="812" y="448" width="224" height="10" rx="5" fill="#ffffff" fill-opacity="0.3"/>
  </g>

  <!-- brand block -->
  <g transform="translate(84 168)">
    <rect x="0" y="0" width="96" height="96" rx="26" fill="url(#og-bg)"/>
    <rect x="0" y="0" width="96" height="96" rx="26" fill="url(#og-v)"/>
    <rect x="2" y="2" width="92" height="92" rx="24" fill="none" stroke="#ffffff" stroke-opacity="0.3" stroke-width="2"/>
    <g transform="translate(48 49) scale(0.205) translate(-256 -258)">${mark('og', { inner: true })}</g>
    <text x="116" y="40" font-family="Unbounded" font-weight="800" font-size="38" fill="url(#og-ink)">BILIONMAIL</text>
    <text x="118" y="72" font-family="Manrope" font-weight="700" font-size="18" letter-spacing="4" fill="#B9A7FF">TEMP MAIL · AUTO OTP</text>

    <text x="0" y="184" font-family="Unbounded" font-weight="800" font-size="58" fill="url(#og-ink)">Temp inbox.</text>
    <text x="0" y="258" font-family="Unbounded" font-weight="800" font-size="58" fill="url(#og-ink)">Instant codes.</text>
    <rect x="0" y="288" width="430" height="8" rx="4" fill="url(#og-accent)"/>
    <text x="0" y="348" font-family="Manrope" font-weight="400" font-size="23" fill="#CFC6F2">Disposable addresses that auto-grab your OTP codes,</text>
    <text x="0" y="382" font-family="Manrope" font-weight="400" font-size="23" fill="#CFC6F2">verification links and attachments — no signup, no spam.</text>
  </g>
  <text x="84" y="586" font-family="JetBrains Mono" font-weight="500" font-size="16" fill="#8E84B8">BILIONMAIL  ·  A BIL!ON VIBEZ PRODUCT</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// Write SVGs + rasterise
// ---------------------------------------------------------------------------
function render(svg, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Manrope' },
  });
  return resvg.render().asPng();
}

const icon = iconSvg();
const maskable = iconSvg({ maskable: true });

writeFileSync(join(pub, 'logo.svg'), icon);
writeFileSync(join(pub, 'favicon.svg'), icon);
writeFileSync(join(pub, 'icon-maskable.svg'), maskable);
writeFileSync(join(pub, 'og-image.svg'), ogSvg());
writeFileSync(join(pub, 'icon-512.png'), render(icon, 512));
writeFileSync(join(pub, 'icon-192.png'), render(icon, 192));
writeFileSync(join(pub, 'icon-maskable-512.png'), render(maskable, 512));
writeFileSync(join(pub, 'apple-touch-icon.png'), render(icon, 180));
writeFileSync(join(pub, 'favicon-48.png'), render(icon, 48));
writeFileSync(join(pub, 'favicon-32.png'), render(icon, 32));
writeFileSync(join(pub, 'favicon-16.png'), render(icon, 16));
writeFileSync(join(pub, 'og-image.png'), render(ogSvg(), 1200));

const ico = await pngToIco([
  render(icon, 16),
  render(icon, 32),
  render(icon, 48),
]);
writeFileSync(join(pub, 'favicon.ico'), ico);

// Wide wordmark is handy for README / press kits.
writeFileSync(join(pub, 'wordmark.svg'), wordmarkSvg());

console.log('Brand assets written to public/');
