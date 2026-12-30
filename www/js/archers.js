// The eleven opponents, drawn as they are in Gareth's darts game, but holding a bow. Same faces, builds and clothes.
const INK = '#1E1B4B', S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, f, x = S) => `<path d="${d}" fill="${f}" ${x}/>`, L = (d, c, w = 5, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`, E = (x, y, a, b, f, k = S) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${k}/>`;
const M = { white: '#F9D8BC', pale: '#FCE3D0', dave: '#F6CBA8', tan: '#E0A67C', olive: '#D9A074', brown: '#B97A4E', dark: '#8A5636', deep: '#6B4430' };

/* h: leg length. t: body length. s: shoulders. b: belly. p: hips. a: arm thickness. f: face width and height */
export const PEOPLE = [
  { name: 'Barry Holt', h: 92, t: 128, s: 52, b: 76, p: 54, a: 25, f: [54, 54], skin: 'dave', hair: '#9CA3AF', top: 'sides', beard: 'mo', shirt: ['panel', '#1D4ED8', '#FACC15'], legs: '#27272A', mouth: 'smile' },
  { name: 'Priya Nair', h: 118, t: 102, s: 35, b: 31, p: 38, a: 16, f: [47, 53], skin: 'olive', hair: '#1C1512', top: 'plait', lash: 1, shirt: ['v', '#0D9488', '#FDE68A'], legs: '#1E293B', mouth: 'smile' },
  { name: 'Kev Doyle', h: 90, t: 114, s: 60, b: 60, p: 48, a: 28, f: [54, 53], skin: 'pale', hair: '#EA580C', top: 'crew', beard: 'full', freckles: 1, shirt: ['polo', '#15803D', '#F8FAFC'], legs: '#44403C', mouth: 'grin', tattoo: 1 },
  { name: 'Margaret Bell', h: 66, t: 96, s: 36, b: 42, p: 46, a: 17, f: [48, 50], skin: 'pale', hair: '#F1F5F9', top: 'curls', lash: 1, glasses: ['round', '#A78BFA'], shirt: ['cardigan', '#C4B5FD', '#FFF1F2'], skirt: '#64748B', mouth: 'smile', pearls: 1, lines: 1 },
  { name: 'Gary Stubbs', h: 78, t: 136, s: 60, b: 98, p: 66, a: 31, f: [61, 55], skin: 'dave', hair: '#8B5E3C', top: 'mullet', beard: 'stubble', shirt: ['flames', '#18181B', '#F97316'], legs: '#3B4A6B', mouth: 'grin', chin: 1 },
  { name: 'Yuki Tanaka', h: 88, t: 90, s: 30, b: 27, p: 31, a: 14, f: [48, 50], skin: 'white', hair: '#1C1512', top: 'fringe', lash: 1, shirt: ['panel', '#DC2626', '#F8FAFC'], legs: '#18181B', mouth: 'smile' },
  { name: 'Omar Haddad', h: 112, t: 120, s: 56, b: 54, p: 46, a: 24, f: [51, 54], skin: 'olive', hair: '#1C1512', top: 'slick', beard: 'full', shirt: ['trim', '#18181B', '#D4A017'], legs: '#18181B', mouth: 'smile' },
  { name: 'Stan Wilkes', h: 104, t: 106, s: 34, b: 34, p: 34, a: 15, f: [45, 54], skin: 'white', hair: '#E5E7EB', top: 'cap', beard: 'walrus', shirt: ['waistcoat', '#78350F', '#E7E5E4'], legs: '#57534E', mouth: 'none', lines: 1 },
  { name: 'Joost Bakker', h: 160, t: 120, s: 46, b: 37, p: 36, a: 19, f: [46, 58], skin: 'pale', hair: '#FDE047', top: 'spiky', shirt: ['slash', '#EA580C', '#1D4ED8'], legs: '#1E3A8A', mouth: 'grin' },
  { name: 'Agnes McLeod', h: 130, t: 122, s: 54, b: 50, p: 50, a: 23, f: [50, 55], skin: 'pale', hair: '#94A3B8', top: 'pixie', lash: 1, shirt: ['check', '#991B1B', '#14532D'], legs: '#334155', mouth: 'flat', lines: 1 },
  { name: 'Colin Peabody', h: 100, t: 120, s: 36, b: 56, p: 60, a: 18, f: [48, 53], skin: 'white', hair: '#78716C', top: 'comb', glasses: ['round', '#57534E'], shirt: ['tie', '#E0F2FE', '#B45309'], legs: '#57534E', mouth: 'flat' },
];

/* ---------- heads, on the same grid as Dave's: the middle of the face is at 100, 95 ---------- */
const CAP = w => `M${100 - w - 2} 92Q${98 - w} 34 100 32Q${102 + w} 34 ${102 + w} 92`;
function back(o) {
  const c = o.hair, [w] = o.f, l = 100 - w, r = 100 + w;
  switch (o.top) {
    case 'bob': return P(`M${l - 14} 138Q${l - 18} 28 100 26Q${r + 18} 28 ${r + 14} 138Q${r - 6} 152 ${r - 14} 130H${l + 14}Q${l + 6} 152 ${l - 14} 138Z`, c);
    case 'fringe': return P(`M${l - 11} 132Q${l - 16} 30 100 28Q${r + 16} 30 ${r + 11} 132L${r - 12} 136H${l + 12}Z`, c);
    case 'curls': return ring(o, 24, 60, 54, 62);
    case 'perm': return E(100, 92, w + 40, 78, c) + [...Array(14)].map((_, i) => E(100 + (w + 34) * Math.cos(i * 0.449), 92 + 70 * Math.sin(i * 0.449), 21, 21, c)).join('') + `<ellipse cx="100" cy="92" rx="${w + 34}" ry="70" fill="${c}"/>`;
    case 'mullet': return P(`M${l - 4} 70L${l - 20} 168Q${l + 10} 186 ${l + 26} 166H${r - 26}Q${r - 10} 186 ${r + 20} 168L${r + 4} 70Z`, c);
    case 'long': return P(`M${l - 6} 66Q${l - 20} 130 ${l - 12} 182Q${l + 14} 192 ${l + 26} 160H${r - 26}Q${r - 14} 192 ${r + 12} 182Q${r + 20} 130 ${r + 6} 66Z`, c);
    case 'mane': return P(`M${l - 8} 60Q${l - 30} 130 ${l - 22} 190Q${l + 10} 204 ${l + 24} 168H${r - 24}Q${r - 10} 204 ${r + 22} 190Q${r + 30} 130 ${r + 8} 60Z`, c);
    case 'plait': return P(`M${r - 12} 60Q${r + 20} 90 ${r + 12} 140Q${r + 22} 158 ${r + 10} 176Q${r + 20} 194 ${r + 6} 214L${r - 8} 210Q${r - 14} 190 ${r - 6} 176Q${r - 14} 158 ${r - 6} 142Z`, c) + L(`M${r - 6} 142L${r + 12} 146M${r - 6} 176L${r + 10} 178`, INK, 4) + P(`M${r - 6} 210L${r + 6} 214 ${r + 4} 230 ${r - 12} 226Z`, c);
    case 'pony': return P(`M${r - 20} 34Q${r + 40} 20 ${r + 36} 92Q${r + 44} 130 ${r + 20} 150Q${r + 18} 104 ${r - 6} 70Z`, c);
    case 'braids': return [-1, 1].map(k => [0, 1, 2].map(i => { const x = 100 + k * (w - 6 + i * 8); return P(`M${x - 6} 70L${x + k * 6 - 7} ${196 - i * 12}Q${x + k * 6} ${204 - i * 12} ${x + k * 6 + 7} ${196 - i * 12}L${x + 7} 70Z`, c) + `<circle cx="${x + k * 6}" cy="${190 - i * 12}" r="5" fill="#FACC15"/>`; }).join('')).join('');
    case 'undercut': return P(`M${100} 40Q${r + 26} 40 ${r + 12} 140Q${r - 4} 152 ${r - 12} 128L${r - 16} 60Z`, c);
    case 'beehive': return P(`M${l - 6} 100Q${l - 14} 40 ${l + 14} 20Q${l + 16} -46 100 -48Q${r - 16} -46 ${r - 14} 20Q${r + 14} 40 ${r + 6} 100Z`, c) + L(`M${l + 14} 14Q100 34 ${r - 14} 10M${l + 20} -14Q100 6 ${r - 20} -18`, INK, 4, 0.45);
    case 'hijab': return '';
    default: return '';
  }
}
function ring(o, n, a, b, y) { const [w] = o.f; return [...Array(13)].map((_, i) => { const t = Math.PI * (0.92 + i * 0.097); return E(100 + (w + 6) * Math.cos(t), 86 + 58 * Math.sin(t), 20, 19, o.hair); }).join('') + `<ellipse cx="100" cy="72" rx="${w}" ry="46" fill="${o.hair}"/>`; }
function front(o) {
  const c = o.hair, [w, g] = o.f, l = 100 - w, r = 100 + w, up = 95 - g;
  switch (o.top) {
    case 'sides': return P(`M${l + 2} 62Q${l - 14} 72 ${l - 8} 98Q${l + 6} 98 ${l + 6} 78Z`, c) + P(`M${r - 2} 62Q${r + 14} 72 ${r + 8} 98Q${r - 6} 98 ${r - 6} 78Z`, c) + L(`M${100 - 20} ${up + 14}Q94 ${up + 8} 106 ${up + 10}`, '#fff', 5, 0.65);
    case 'bob': return P(`${CAP(w)}Q${r - 8} 66 ${r - 24} 56Q100 76 ${l + 22} 60Q${l + 4} 70 ${l - 2} 92Z`, c);
    case 'fringe': return P(`M${l - 5} 90Q${l - 6} 28 100 28Q${r + 6} 28 ${r + 5} 90L${r - 6} 74H${l + 6}Z`, c);
    case 'short': return P(`${CAP(w)}Q${r - 2} 72 ${r - 14} 60Q100 48 ${l + 14} 60Q${l + 2} 72 ${l - 2} 92Z`, c);
    case 'crew': return P(`M${l - 1} 82Q${l + 2} 38 ${l + 26} 30H${r - 26}Q${r - 2} 38 ${r + 1} 82Q${r - 6} 58 ${r - 18} 56H${l + 18}Q${l + 6} 58 ${l - 1} 82Z`, c);
    case 'part': return P(`${CAP(w)}Q${r - 2} 66 ${r - 10} 60Q${100} 58 ${l + 24} 42Q${l + 22} 64 ${l + 4} 70Z`, c) + L(`M${l + 24} 42Q${l + 30} 36 ${l + 34} 34`, INK, 4);
    case 'plait': case 'pony': return P(`${CAP(w)}Q${r - 6} 60 100 48Q${l + 6} 60 ${l - 2} 92Z`, c) + (o.top === 'pony' ? E(r - 10, 40, 9, 11, '#FACC15') : L('M100 34V48', INK, 3));
    case 'curls': return [...Array(5)].map((_, i) => E(100 - w * 0.72 + i * w * 0.36, 48 + Math.abs(i - 2) * 6, 17, 15, c)).join('');
    case 'fade': return P(`M${l + 1} 76L${l + 2} 14Q100 2 ${r - 2} 14L${r - 1} 76Q${r - 6} 60 ${r - 16} 54H${l + 16}Q${l + 6} 60 ${l + 1} 76Z`, c);
    case 'mullet': return P(`${CAP(w)}Q${r - 4} 62 ${r - 18} 58L${r - 26} 68 ${r - 34} 56 100 68 ${l + 34} 56 ${l + 26} 68 ${l + 18} 58Q${l + 4} 62 ${l - 2} 92Z`, c);
    case 'slick': return P(`${CAP(w)}Q${r - 4} 60 ${r - 18} 52Q100 40 ${l + 18} 52Q${l + 4} 60 ${l - 2} 92Z`, c) + L(`M${l + 24} 44Q${l + 34} 38 ${l + 44} 38M${100} 40Q112 36 122 40`, '#fff', 4, 0.35);
    case 'perm': return [...Array(5)].map((_, i) => E(100 - w * 0.8 + i * w * 0.4, 44 + Math.abs(i - 2) * 7, 19, 17, c)).join('');
    case 'cap': return P(`M${l + 1} 74Q${l - 10} 84 ${l - 4} 106Q${l + 8} 100 ${l + 7} 80ZM${r - 1} 74Q${r + 10} 84 ${r + 4} 106Q${r - 8} 100 ${r - 7} 80Z`, c) + P(`M${l - 10} 66Q${l - 8} 18 104 16Q${r + 14} 18 ${r + 12} 62Q100 40 ${l - 10} 66Z`, '#A8A29E') + P(`M${l - 14} 70Q${l + 4} 44 ${r - 10} 52Q${l + 40} 56 ${l + 14} 78Q${l - 6} 84 ${l - 14} 70Z`, '#78716C') + L(`M${l + 30} 28 ${l + 44} 50M100 18 108 46M${r - 22} 26 ${r - 14} 50`, '#78716C', 3);
    case 'undercut': return P(`M${l + 8} 52Q${l + 10} 26 100 26Q${r + 10} 28 ${r + 6} 96Q${r - 4} 74 ${r - 14} 62Q100 72 ${l + 8} 52Z`, c) + L(`M${l + 2} 78 ${l + 6} 60M${l + 8} 80 ${l + 13} 62`, '#6B7280', 4, 0.7);
    case 'curly': return [...Array(9)].map((_, i) => { const t = Math.PI * (1.02 + i * 0.12); return E(100 + (w - 2) * Math.cos(t), 82 + 46 * Math.sin(t), 17, 16, c); }).join('') + `<ellipse cx="100" cy="50" rx="${w - 12}" ry="12" fill="${c}"/>`;
    case 'wrap': return P(`M${l - 6} 78Q${l - 16} 6 100 0Q${r + 16} 6 ${r + 6} 78Q100 40 ${l - 6} 78Z`, '#FACC15') + E(118, -2, 24, 17, '#F97316') + E(92, -6, 20, 15, '#FACC15') + L(`M${l + 4} 54Q100 18 ${r - 2} 50M${l + 10} 34Q100 4 ${r - 8} 30`, '#DC2626', 6);
    case 'spiky': return P(`M${l - 1} 82Q${l - 2} 56 ${l + 4} 46L${l - 2} 20 ${l + 20} 30 ${l + 24} 6 ${l + 42} 26 100 0 ${r - 34} 24 ${r - 18} 8 ${r - 14} 32 ${r + 6} 24 ${r - 4} 48Q${r + 2} 58 ${r + 1} 82Q${r - 4} 60 ${r - 16} 56H${l + 16}Q${l + 4} 60 ${l - 1} 82Z`, c);
    case 'long': case 'mane': return P(`${CAP(w)}Q${r - 2} 66 ${r - 20} 54Q112 46 100 42Q88 46 ${l + 20} 54Q${l + 2} 66 ${l - 2} 92Z`, c);
    case 'beehive': return P(`M${l - 4} 88Q${l - 2} 40 100 40Q${r + 2} 40 ${r + 4} 88Q${r - 8} 58 100 62Q${l + 8} 58 ${l - 4} 88Z`, c);
    case 'turban': return P(`M${l - 9} 78Q${l - 22} 4 100 -4Q${r + 22} 4 ${r + 9} 78Q${r - 10} 54 100 40Q${l + 10} 54 ${l - 9} 78Z`, '#1D4ED8') + L(`M${l - 6} 58Q${l + 30} 34 104 -2M${r + 6} 58Q${r - 30} 34 96 -2M${l - 2} 34Q${l + 26} 22 ${l + 40} 2M${r + 2} 34Q${r - 26} 22 ${r - 40} 2`, '#1E3A8A', 5);
    case 'quiff': return P(`M${l - 1} 84Q${l - 4} 40 ${l + 16} 34Q${l + 24} 4 ${r - 14} 8Q${r + 10} 14 ${r} 40Q${r + 4} 60 ${r + 1} 84Q${r - 6} 62 ${r - 14} 54Q100 58 ${l + 18} 52Q${l + 4} 62 ${l - 1} 84Z`, c) + L(`M${l + 32} 26Q100 14 ${r - 18} 22`, '#fff', 4, 0.3);
    case 'messy': return P(`M${l - 6} 88L${l - 12} 66 ${l - 2} 62 ${l - 12} 40 ${l + 6} 40 ${l + 8} 18 ${l + 26} 28 100 8 ${r - 24} 26 ${r - 4} 16 ${r - 4} 38 ${r + 14} 42 ${r + 2} 60 ${r + 10} 74 ${r + 3} 88 ${r - 8} 64 ${r - 20} 72 ${r - 30} 56 98 70 ${l + 28} 56 ${l + 18} 72 ${l + 8} 62Z`, c);
    case 'pixie': return P(`M${l - 4} 96Q${l - 10} 30 100 28Q${r + 10} 30 ${r + 4} 96L${r - 6} 74Q${r - 26} 72 ${l + 30} 50Q${l + 20} 70 ${l + 4} 76Z`, c);
    case 'shaved': return `<path d="M${l + 2} 78Q${l + 4} 42 100 ${up + 1}Q${r - 4} 42 ${r - 2} 78Q${r - 8} 58 100 54Q${l + 8} 58 ${l + 2} 78Z" fill="${c}" opacity=".35"/>` + L(`M84 ${up + 12}Q92 ${up + 8} 102 ${up + 9}`, '#fff', 5, 0.6);
    case 'comb': return P(`M${l + 2} 66Q${l - 12} 76 ${l - 7} 98Q${l + 6} 96 ${l + 6} 78ZM${r - 2} 66Q${r + 12} 76 ${r + 7} 98Q${r - 6} 96 ${r - 6} 78Z`, c) + L(`M${l + 4} 62Q${l + 20} 34 ${r - 12} 46M${l + 5} 66Q${l + 26} 44 ${r - 8} 54M${l + 8} 56Q${l + 24} 28 ${r - 20} 40`, c, 4);
    case 'hijab': return `<path fill-rule="evenodd" d="M100 20Q${r + 26} 22 ${r + 18} 100Q${r + 24} 150 ${r + 2} 178Q100 208 ${l - 2} 178Q${l - 24} 150 ${l - 18} 100Q${l - 26} 22 100 20ZM100 52Q${l + 6} 54 ${l + 6} 98Q${l + 8} 142 100 146Q${r - 8} 142 ${r - 6} 98Q${r - 6} 54 100 52Z" fill="#5EEAD4" ${S}/>` + L(`M${l + 6} 150Q100 188 ${r - 2} 146M${l - 2} 162Q100 204 ${r + 4} 158`, '#0D9488', 4);
    case 'braids': return P(`${CAP(w)}Q${r - 6} 58 100 46Q${l + 6} 58 ${l - 2} 92Z`, c) + L(`M100 34V46M${l + 26} 40 ${l + 20} 56M${r - 26} 40 ${r - 20} 56`, '#57534E', 3);
    default: return '';
  }
}
function beard(o) {
  const c = o.hair === '#F1F5F9' ? o.hair : o.hair, [w, g] = o.f, l = 100 - w, r = 100 + w, y = 95 + g, jaw = (d, up = 96) => P(`M${l + 1} ${up}Q${l} ${y - 4} 100 ${y + d}Q${r} ${y - 4} ${r - 1} ${up}Q${r - 12} 118 ${r - 24} 108Q100 100 ${l + 24} 108Q${l + 12} 118 ${l + 1} ${up}Z`, c);
  switch (o.beard) {
    case 'mo': return P('M100 107Q80 98 64 118Q84 124 100 115Q116 124 136 118Q120 98 100 107Z', c);
    case 'walrus': return P('M100 104Q76 96 58 124Q66 140 82 134Q94 134 100 124Q106 134 118 134Q134 140 142 124Q124 96 100 104Z', c);
    case 'full': return jaw(6); case 'long': return jaw(30); case 'viking': return jaw(16) + P(`M84 ${y + 8}Q80 ${y + 34} 86 ${y + 50}H114Q120 ${y + 34} 116 ${y + 8}Z`, c) + L(`M84 ${y + 30}H116`, '#78350F', 8);
    case 'goatee': return P('M100 107Q84 101 74 114L76 134Q80 154 100 156Q120 154 124 134L126 114Q116 101 100 107Z', c);
    case 'chops': return P(`M${l + 1} 78L${l - 1} 112Q${l + 6} 134 ${l + 22} 138L${l + 20} 112 ${l + 9} 100ZM${r - 1} 78L${r + 1} 112Q${r - 6} 134 ${r - 22} 138L${r - 20} 112 ${r - 9} 100Z`, c);
    case 'stubble': return `<g fill="${INK}" opacity=".42">${[[68, 126], [74, 134], [84, 140], [93, 143], [107, 143], [116, 140], [126, 134], [132, 126], [80, 129], [120, 129], [70, 117], [130, 117]].map(([x, z]) => `<circle cx="${100 + (x - 100) * w / 52}" cy="${z}" r="1.7"/>`).join('')}</g>`;
    default: return '';
  }
}
function mouth(o) {
  const big = o.beard && !['stubble', 'chops', 'mo'].includes(o.beard);
  switch (o.mouth) {
    case 'none': return ''; case 'flat': return L('M82 122Q100 127 118 122', INK, 5);
    case 'smirk': return L('M82 121Q104 130 120 116', INK, 5) + L('M121 111Q125 115 123 120', INK, 4);
    case 'grin': return `<path d="M72 114Q100 ${big ? 146 : 142} 128 114Z" fill="#8B1A2B" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M78 116.5H122L118 124H82Z" fill="#fff"/>`;
    case 'open': return `<path d="M78 113Q100 108 122 113Q121 138 100 140Q79 138 78 113Z" fill="#8B1A2B" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M83 114.500H117L115 120H85Z" fill="#fff"/><ellipse cx="100" cy="134" rx="10" ry="4" fill="#F87171"/>`;
    default: return `<path d="M76 115Q100 134 124 115Z" fill="#8B1A2B" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M81 117H119L116 122H84Z" fill="#fff"/>`;
  }
}
function head(o) {
  const skin = M[o.skin], [w, g] = o.f, ex = w * 0.385, dark = ['dark', 'deep', 'brown'].includes(o.skin), brow = o.hair === '#F472B6' ? '#6B3A2A' : ['#FACC15', '#FDE047'].includes(o.hair) ? '#B98514' : o.hair === '#F1F5F9' ? '#94A3B8' : o.hair;
  let s = back(o); if (o.top !== 'hijab') s += E(100 - w + 1, 100, 10, 11, skin) + E(100 + w - 1, 100, 10, 11, skin);
  if (o.ear) s += [-1, 1].map(k => `<circle cx="${100 + k * (w + 2)}" cy="118" r="7" fill="none" stroke="${INK}" stroke-width="8"/><circle cx="${100 + k * (w + 2)}" cy="118" r="7" fill="none" stroke="${o.ear}" stroke-width="4"/>`).join('');
  s += E(100, 95, w, g, skin); if (o.chin) s += L(`M${100 - w * 0.42} ${95 + g - 10}Q100 ${95 + g + 1} ${100 + w * 0.42} ${95 + g - 10}`, INK, 3.5, 0.55);
  s += beard(o).replace(/^/, o.beard === 'mo' || o.beard === 'walrus' ? '<!--' : '').replace(/$/, o.beard === 'mo' || o.beard === 'walrus' ? '-->' : '');
  for (const k of [-1, 1]) { const x = 100 + k * ex; s += `<g data-d="eye">${E(x, 92, 10.5, 12.5, '#fff', `stroke="${INK}" stroke-width="4"`)}<circle cx="${x - k * 2}" cy="95" r="5" fill="${INK}"/></g>`; if (o.lash) s += L(`M${x + k * 9} 86l${k * 7} -5M${x + k * 6} 82l${k * 5} -6`, INK, 3.5); }
  const by = o.lash ? 71 : 72, t = o.lash ? 4.5 : 6.5; s += `<path data-d="brows" d="M${100 - ex - 13} ${by + 2}Q${100 - ex} ${by - 8} ${100 - ex + 12} ${by}M${100 + ex - 12} ${by}Q${100 + ex} ${by - 8} ${100 + ex + 13} ${by + 2}" stroke="${brow}" stroke-width="${t}" fill="none" stroke-linecap="round"/>`;
  s += [-1, 1].map(k => `<circle cx="${100 + k * (w - 15)}" cy="112" r="7" fill="${dark ? '#F0526B' : '#FF7A90'}" opacity="${dark ? 0.3 : 0.38}"/>`).join('');
  if (o.freckles) s += `<g fill="#C2703D">${[[66, 105], [73, 109], [79, 104], [121, 104], [127, 109], [134, 105]].map(([x, y]) => `<circle cx="${100 + (x - 100) * w / 52}" cy="${y}" r="2"/>`).join('')}</g>`;
  if (o.lines) s += L(`M${100 - ex - 17} 98l-6 4M${100 + ex + 17} 98l6 4M${100 - 27} 111Q${100 - 31} 118 ${100 - 29} 124M127 111Q131 118 129 124`, INK, 2.5, 0.4);
  s += `<g data-d="mouth">${mouth(o)}</g>`; if (o.beard === 'mo' || o.beard === 'walrus') s += beard(o);
  if (o.glasses) { const [k, c] = o.glasses; s += [-1, 1].map(d => k === 'round' ? `<circle cx="${100 + d * ex}" cy="93" r="18.5" fill="#fff" fill-opacity=".16" stroke="${c}" stroke-width="5"/>` : `<rect x="${100 + d * ex - 18}" y="77" width="36" height="30" rx="7" fill="#fff" fill-opacity=".14" stroke="${c}" stroke-width="5.5"/>`).join('') + L(`M${100 - ex + 18} 90Q100 86 ${100 + ex - 18} 90M${100 - ex - 18} 90L${100 - w + 1} 88M${100 + ex + 18} 90L${100 + w - 1} 88`, c, 4.5); }
  return s + front(o);
}

/* ---------- bodies ---------- */
const mul = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
function shirt(o, id, d, y0, y1, s, b) {
  const [k, c, e] = o.shirt, X = 150, m = y1 - y0, all = (x, y, w, h, f, a = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" opacity="${a}"/>`; let i = '', top = '';
  const neck = f => P(`M${X - 21} ${y0 - 3}L${X} ${y0 + 22} ${X + 21} ${y0 - 3}L${X + 13} ${y0 - 10}H${X - 13}Z`, f), collar = f => P(`M${X - 20} ${y0 - 7}L${X} ${y0 + 12} ${X - 15} ${y0 + 27} ${X - 30} ${y0 + 3}Z`, f) + P(`M${X + 20} ${y0 - 7}L${X} ${y0 + 12} ${X + 15} ${y0 + 27} ${X + 30} ${y0 + 3}Z`, f), skin = M[o.skin];
  switch (k) {
    case 'panel': i = P(`M${X - 130} ${y0}H${X - s * 0.56}Q${X - b * 0.42} ${y0 + m * 0.5} ${X - b * 0.55} ${y1 + 9}H${X - 130}Z`, e) + P(`M${X + 130} ${y0}H${X + s * 0.56}Q${X + b * 0.42} ${y0 + m * 0.5} ${X + b * 0.55} ${y1 + 9}H${X + 130}Z`, e); top = collar(e); break;
    case 'hoop': for (let y = y0 + 22; y < y1 + 10; y += 34) i += all(0, y, 300, 15, e); top = neck(skin); break;
    case 'slash': i = P(`M${X - 130} ${y1 + 20}L${X + 130} ${y0 - 4}V${y0 + 36}L${X - 80} ${y1 + 40}Z`, e); top = collar(e); break;
    case 'trim': i = L(`M${X - 130} ${y0 + 44}L${X} ${y0 + 78} ${X + 130} ${y0 + 44}`, e, 12) + L(`M${X - 130} ${y0 + 64}L${X} ${y0 + 98} ${X + 130} ${y0 + 64}`, e, 5); top = collar(e); break;
    case 'v': i = P(`M${X - 28} ${y0 - 10}L${X} ${y0 + 48} ${X + 28} ${y0 - 10}Z`, skin) + L(`M${X - 30} ${y0 - 10}L${X} ${y0 + 53} ${X + 30} ${y0 - 10}`, e, 7); break;
    case 'polo': top = collar(e) + L(`M${X} ${y0 + 12}V${y0 + 40}`, INK, 4) + `<circle cx="${X + 6}" cy="${y0 + 33}" r="2.500" fill="${INK}"/>`; i = all(0, y1 - 12, 300, 14, e); break;
    case 'collar': top = collar(e) + L(`M${X} ${y0 + 14}V${y1 - 4}`, INK, 4) + [0.35, 0.58, 0.8].map(q => `<circle cx="${X + 7}" cy="${y0 + m * q}" r="3" fill="${e}"/>`).join(''); break;
    case 'flames': { let q = `M${X - 140} ${y1 + 30}`; for (let j = 0; j <= 9; j++) { const x = X - 126 + j * 28; q += `Q${x - 6} ${y1 - 34} ${x + (j % 2 ? 4 : 8)} ${y1 - (j % 2 ? 86 : 62)}Q${x + 6} ${y1 - 30} ${x + 14} ${y1 - 22}`; } i = P(q + `L${X + 160} ${y1 + 30}Z`, e) + `<path d="${q}L${X + 160} ${y1 + 30}Z" fill="#FACC15" transform="translate(0 34)"/>`; top = collar(e); break; }
    case 'cardigan': i = P(`M${X - 17} ${y0 - 12}L${X} ${y0 + 58} ${X + 17} ${y0 - 12}Z`, e) + L(`M${X} ${y0 + 58}V${y1 + 10}`, INK, 4) + [0.62, 0.78, 0.92].map(q => `<circle cx="${X + 8}" cy="${y0 + m * q}" r="3.500" fill="${INK}"/>`).join('') + L(`M${X - b * 0.72} ${y0 + m * 0.75}h${b * 0.4}M${X + b * 0.32} ${y0 + m * 0.75}h${b * 0.4}`, mul(c, 0.72), 5); top = o.bow || o.pearls ? '' : ''; break;
    case 'waistcoat': i = `<path d="${d}" fill="${e}"/>` + P(`M${X - s * 0.62} ${y0 - 6}L${X} ${y0 + 66} ${X + s * 0.62} ${y0 - 6}L${X + 130} ${y0 + 30}V${y1 + 20}H${X - 130}V${y0 + 30}Z`, c) + L(`M${X} ${y0 + 66}V${y1 + 6}`, INK, 4) + [0.66, 0.79, 0.92].map(q => `<circle cx="${X + 7}" cy="${y0 + m * q}" r="3" fill="#FDE68A"/>`).join(''); top = collar(e); break;
    case 'dungarees': i = `<path d="${d}" fill="${e}"/>` + [0, 1, 2, 3].map(j => all(0, y0 + 14 + j * 26, 300, 9, '#F472B6', 0.9)).join('') + P(`M${X - s * 0.62} ${y0 + 34}H${X + s * 0.62}L${X + 90} ${y0 + 74}V${y1 + 20}H${X - 90}V${y0 + 74}Z`, c) + P(`M${X - s * 0.62} ${y0 + 42}L${X - s * 0.66} ${y0 - 10}h12L${X - s * 0.3} ${y0 + 42}ZM${X + s * 0.62} ${y0 + 42}L${X + s * 0.66} ${y0 - 10}h-12L${X + s * 0.3} ${y0 + 42}Z`, c) + [-1, 1].map(q => `<circle cx="${X + q * s * 0.46}" cy="${y0 + 42}" r="4.500" fill="#FACC15" stroke="${INK}" stroke-width="3"/>`).join('') + `<rect x="${X - 13}" y="${y0 + 54}" width="26" height="20" rx="3" fill="${mul(c, 0.86)}" stroke="${INK}" stroke-width="4"/>`; break;
    case 'pattern': for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) i += `<g transform="translate(${X - 116 + x * 30 + (y % 2) * 15} ${y0 + 8 + y * 26})"><path d="M0 -10 9 0 0 10 -9 0Z" fill="${e}"/><circle r="3.500" fill="#DC2626"/></g>`; i += P(`M${X - 24} ${y0 - 10}Q${X} ${y0 + 34} ${X + 24} ${y0 - 10}Z`, skin); break;
    case 'flowers': for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) i += `<g transform="translate(${X - 96 + x * 34 + (y % 2) * 17} ${y0 + 10 + y * 25}) rotate(${x * 40 + y * 25})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-6" rx="4" ry="6" fill="${(x + y) % 2 ? '#F472B6' : e}" transform="rotate(${a})"/>`).join('')}<circle r="3" fill="#F97316"/></g>`; top = P(`M${X - 15} ${y0 - 8}L${X} ${y0 + 36} ${X + 15} ${y0 - 8}Z`, skin) + collar(c); break;
    case 'leopard': for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) i += `<ellipse cx="${X - 112 + x * 23 + (y % 2) * 11}" cy="${y0 + 8 + y * 18}" rx="6.500" ry="5" fill="#B45309" stroke="${e}" stroke-width="3.500" stroke-dasharray="11 5" transform="rotate(${(x * 47 + y * 31) % 90} ${X - 112 + x * 23} ${y0 + 8 + y * 18})"/>`; i += P(`M${X - 30} ${y0 - 10}Q${X} ${y0 + 44} ${X + 30} ${y0 - 10}Z`, skin); break;
    case 'check': for (let x = 0; x < 300; x += 32) i += all(x, y0 - 20, 14, 240, e, 0.75); for (let y = y0 - 6; y < y1 + 10; y += 32) i += all(0, y, 300, 14, e, 0.75); for (let y = y0 + 8; y < y1 + 10; y += 32) i += all(0, y, 300, 3, '#FACC15', 0.8); top = collar(c) + L(`M${X} ${y0 + 14}V${y1 - 4}`, INK, 4); break;
    case 'tank': i = P(`M${X - 27} ${y0 - 12}Q${X - 24} ${y0 + 32} ${X} ${y0 + 34}Q${X + 24} ${y0 + 32} ${X + 27} ${y0 - 12}Z`, skin) + P(`M${X - 130} ${y0 - 10}H${X - 44}Q${X - 46} ${y0 + 40} ${X - 130} ${y0 + 62}Z`, skin) + P(`M${X + 130} ${y0 - 10}H${X + 44}Q${X + 46} ${y0 + 40} ${X + 130} ${y0 + 62}Z`, skin) + L(`M${X - 30} ${y0 + 66}Q${X - 14} ${y0 + 78} ${X} ${y0 + 68}Q${X + 14} ${y0 + 78} ${X + 30} ${y0 + 66}`, '#CBD5E1', 4); break;
    case 'tie': i = L(`M${X - 130} ${y1 - 1}H${X + 130}`, c, 4); top = P(`M${X - 7} ${y0 + 8}H${X + 7}L${X + 5} ${y0 + 20} ${X + 13} ${y0 + m * 0.66} ${X} ${y0 + m * 0.78} ${X - 13} ${y0 + m * 0.66} ${X - 5} ${y0 + 20}Z`, e) + collar('#F8FAFC') + `<rect x="${X + 17}" y="${y0 + 42}" width="19" height="21" rx="2" fill="${mul(c, 0.93)}" stroke="${INK}" stroke-width="3.500"/>` + L(`M${X + 22} ${y0 + 36}V${y0 + 48}M${X + 29} ${y0 + 36}V${y0 + 48}`, '#DC2626', 4); break;
    case 'long': i = L(`M${X - 120} ${y1 - 14}Q${X} ${y1} ${X + 120} ${y1 - 14}`, e, 8); break;
    case 'hoodie': i = P(`M${X - b * 0.62} ${y1 - 8}L${X - b * 0.4} ${y0 + m * 0.6}H${X + b * 0.4}L${X + b * 0.62} ${y1 - 8}Z`, mul(c, 0.86)); top = P(`M${X - 34} ${y0 + 8}Q${X - 32} ${y0 - 18} ${X} ${y0 - 14}Q${X + 32} ${y0 - 18} ${X + 34} ${y0 + 8}Q${X} ${y0 + 34} ${X - 34} ${y0 + 8}Z`, mul(c, 0.86)) + P(`M${X - 16} ${y0 - 6}Q${X} ${y0 + 18} ${X + 16} ${y0 - 6}Z`, e) + L(`M${X - 11} ${y0 + 16}V${y0 + 42}M${X + 11} ${y0 + 16}V${y0 + 38}`, '#F8FAFC', 4); break;
    case 'open': i = P(`M${X - 20} ${y0 - 10}L${X} ${y0 + 64} ${X + 20} ${y0 - 10}Z`, skin) + L(`M${X - 6} ${y0 + 34}l4 5M${X + 5} ${y0 + 32}l-3 6M${X} ${y0 + 44}l1 6`, INK, 2.5, 0.5); top = collar(c) + L(`M${X - 15} ${y0 + 4}Q${X} ${y0 + 40} ${X + 15} ${y0 + 4}`, INK, 7.5) + L(`M${X - 15} ${y0 + 4}Q${X} ${y0 + 40} ${X + 15} ${y0 + 4}`, e, 4) + L(`M${X} ${y0 + 64}V${y1 - 4}`, INK, 4); break;
    case 'track': i = L(`M${X} ${y0}V${y1 + 6}`, INK, 5) + all(0, y1 - 13, 300, 14, mul(c, 0.8)); top = P(`M${X - 22} ${y0 + 6}L${X - 20} ${y0 - 14}H${X + 20}L${X + 22} ${y0 + 6}L${X} ${y0 + 18}Z`, e); break;
  }
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${c}"/><g clip-path="url(#${id})">${i}</g><path d="${d}" fill="none" ${S}/>${top}`;
}
/** One person, standing, as SVG. id has to be different for each one on the page. */
/** kind: 'archer' has a bow and arms that move; 'bust' is just head and shoulders. */
export function person(o, id = o.name.replace(/\W/g, ''), kind = 'archer') {
  const X = 150, foot = 474, z = 0.8, [w, g] = o.f, y1 = foot - 12 - o.h, y0 = y1 - o.t, skin = M[o.skin], hy = y0 - g * z + 1, c = o.shirt[1], { s, b, p, a } = o, sleeve = o.shirt[0] === 'waistcoat' || o.shirt[0] === 'dungarees' ? o.shirt[2] : c, long = ['cardigan', 'long', 'hoodie', 'track', 'waistcoat'].includes(o.shirt[0]), fat = b > p + 8;
  const body = `M${X - 17} ${y0 - 6}Q${X - s * 0.7} ${y0 - 2} ${X - s} ${y0 + 17}Q${X - s - 2} ${y0 + 34} ${X - Math.max(b, s * 0.86) + (fat ? 6 : 2)} ${y0 + o.t * 0.4}Q${X - b - (fat ? 6 : 0)} ${y0 + o.t * 0.68} ${X - (fat ? b * 0.86 : p)} ${y1 + (fat ? 2 : 6)}Q${X} ${y1 + (fat ? 22 : 10)} ${X + (fat ? b * 0.86 : p)} ${y1 + (fat ? 2 : 6)}Q${X + b + (fat ? 6 : 0)} ${y0 + o.t * 0.68} ${X + Math.max(b, s * 0.86) - (fat ? 6 : 2)} ${y0 + o.t * 0.4}Q${X + s + 2} ${y0 + 34} ${X + s} ${y0 + 17}Q${X + s * 0.7} ${y0 - 2} ${X + 17} ${y0 - 6}Z`;
  const limb = (d, k, t) => L(d, INK, t + 9) + L(d, k, t); let v = '';
  // legs, or a skirt with shoes under it
  const lw = Math.min(p * 0.86, 24 + p * 0.3), lx = p - lw / 2 - 1, shoe = k => P(`M${X + k * (lx - lw * 0.42)} ${foot}V${foot - 13}Q${X + k * lx} ${foot - 22} ${X + k * (lx + lw * 0.45)} ${foot - 13}Q${X + k * (lx + lw * 0.45 + 13)} ${foot - 10} ${X + k * (lx + lw * 0.45 + 13)} ${foot}Z`, o.skirt ? '#BE123C' : '#27272A');
  if (o.skirt) v += [-1, 1].map(k => limb(`M${X + k * lx * 0.7} ${y1}V${foot - 14}`, skin, Math.min(18, lw * 0.6))).join('') + [-1, 1].map(k => P(`M${X + k * (lx * 0.7 - 11)} ${foot}V${foot - 12}Q${X + k * lx * 0.7} ${foot - 20} ${X + k * (lx * 0.7 + 12)} ${foot - 12}L${X + k * (lx * 0.7 + 20)} ${foot}Z`, '#7F1D1D')).join('') + P(`M${X - p + 2} ${y1 - 14}L${X - p - 9} ${y1 + o.h * 0.6}Q${X} ${y1 + o.h * 0.6 + 14} ${X + p + 9} ${y1 + o.h * 0.6}L${X + p - 2} ${y1 - 14}Z`, o.skirt) + (o.shirt[0] === 'pattern' ? [...Array(7)].map((_, i) => `<g transform="translate(${X - p + 8 + i * (p * 2 - 16) / 6} ${y1 + o.h * 0.42})"><path d="M0 -10 9 0 0 10 -9 0Z" fill="${o.shirt[2]}"/><circle r="3.500" fill="#DC2626"/></g>`).join('') : '');
  else v += shoe(-1) + shoe(1) + P(`M${X - p} ${y1 - 12}L${X - p + 1} ${foot - 13}H${X - p + lw}L${X} ${y1 + 32} ${X + p - lw} ${foot - 13}H${X + p - 1}L${X + p} ${y1 - 12}Z`, o.legs) + (o.shirt[0] === 'track' ? L(`M${X - p + 7} ${y1 + 8}V${foot - 16}M${X + p - 7} ${y1 + 8}V${foot - 16}`, '#F8FAFC', 5) : '');
  // arms hang at their sides unless they are shooting
  const sx = s - a * 0.42, sy = y0 + 13 + a * 0.4, ex = Math.max(sx + 11, b + a * 0.2), hang = `M${X - sx} ${sy}Q${X - ex - 9} ${sy + 34} ${X - ex - 3} ${sy + 62}T${X - ex + 3} ${sy + 104}`, up = `M${X - sx} ${sy}Q${X - ex - 7} ${sy + 24} ${X - ex - 5} ${sy + 42}`;
  const flip = d => `<g transform="translate(${2 * X} 0) scale(-1 1)">${d}</g>`, side = limb(hang, long ? sleeve : skin, a) + E(X - ex + 3, sy + 112, a * 0.56, a * 0.62, skin) + (!long && !o.bare ? limb(up, sleeve, a + 5) : '');
  if (kind === 'bust') v += side + flip(side);
  v += `<rect x="${X - 13}" y="${y0 - 22}" width="26" height="34" fill="${skin}" ${S}/>` + shirt(o, 'b' + id, body, y0, y1, s, b);
  if (fat) v += L(`M${X - b * 0.5} ${y1 - 2}Q${X} ${y1 + 11} ${X + b * 0.5} ${y1 - 2}`, INK, 3, 0.25);
  if (o.pearls) v += [-3, -2, -1, 0, 1, 2, 3].map(i => `<circle cx="${X + i * 7}" cy="${y0 + 16 - i * i * 1.7}" r="4" fill="#FFFBEB" stroke="${INK}" stroke-width="2.500"/>`).join('');
  v += `<g data-d="head" data-at="translate(${X} ${hy}) | scale(${z}) translate(-100 -95)" transform="translate(${X} ${hy}) scale(${z}) translate(-100 -95)">${head(o)}</g>`;
  // the bow arm, the bow, and the drawing arm in front. Archer moves them.
  const tone = long ? sleeve : skin, two = (n, c, t) => `<path data-d="${n}" fill="none" stroke="${INK}" stroke-width="${t + 9}" stroke-linecap="round" stroke-linejoin="round"/><path data-d="${n}" fill="none" stroke="${c}" stroke-width="${t}" stroke-linecap="round" stroke-linejoin="round"/>`, puff = n => !long && !o.bare ? two(n, sleeve, a + 5) : '';
  if (kind === 'archer') v += two('arm1', tone, a) + puff('cuff1') + `<path data-d="bow" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path data-d="bow" fill="none" stroke="#D08A3C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path data-d="tips" fill="none" stroke="#F5E9C8" stroke-width="7" stroke-linecap="round"/><path data-d="string" fill="none" stroke="${INK}" stroke-width="2.600"/><g data-d="arrow">${L('M4 0H118', INK, 8)}${L('M4 0H118', '#E9C98F', 3.5)}${P('M118 -6L134 0 118 6Z', '#CBD5E1', `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`)}${P('M2 -2L9 -11H27L33 -2ZM2 2L9 11H27L33 2Z', '#2563EB', `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`)}</g><g data-d="fist1"><rect x="-6" y="-17" width="12" height="34" rx="5" fill="#8C1D22" stroke="${INK}" stroke-width="4"/>${E(0, 0, a * 0.52, a * 0.6, skin)}</g>` + two('arm2', tone, a) + puff('cuff2') + `<g data-d="fist2">${E(0, 0, a * 0.58, a * 0.56, skin)}${L(`M${-a * 0.05} ${-a * 0.24}H${a * 0.34}M${-a * 0.05} ${a * 0.1}H${a * 0.36}`, INK, 3, 0.8)}</g>`;
  if (o.bow) v += P(`M${X} ${y0 + 9}L${X - 18} ${y0}V${y0 + 19}ZM${X} ${y0 + 9}L${X + 18} ${y0}V${y0 + 19}Z`, o.bow) + E(X, y0 + 9, 5, 6, o.bow);
  const data = [X, y0, s, sx, sy, a, b].map(n => +n.toFixed(1)).join(' ');
  return `<svg class="player" viewBox="0 14 344 472" role="img" aria-label="${o.name}" data-pose="${data}"><ellipse cx="${X}" cy="${foot + 1}" rx="${p + 34}" ry="8" fill="${INK}" opacity=".18"/>${v}</svg>`;
}
/** Just their head and shoulders. */
export const portrait = (o, id = 'face') => person(o, id, 'bust').replace(/viewBox="[^"]*"/, `viewBox="75 ${Math.round(462 - o.h - o.t - o.f[1] * 1.6 - 24)} 150 150"`);

const mix = (a, b, t) => a + (b - a) * t, soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/* Seconds: starts drawing, fully drawn, lets go */
const DRAW = 0.35, HOLD = 1.2, GO = 1.6;
/** One opponent on the range: stands, draws, shoots, and is pleased or fed up about it. */
export class Archer {
  constructor(box) { this.box = box; this.t = 0; this.go = null; this.busy = false; this.rate = 1; this.blink = 0; this.next = 2; this.hop = 0; }
  set(o) {
    if (this.o && this.o.name === o.name) return; this.o = o; this.box.innerHTML = person(o, 'foe'); const e = this.e = {}; for (const n of ['arm1', 'arm2', 'cuff1', 'cuff2', 'bow', 'tips', 'string', 'arrow', 'fist1', 'fist2', 'eye', 'head', 'brows', 'mouth']) e[n] = [...this.box.querySelectorAll(`[data-d="${n}"]`)];
    this.svg = this.box.firstElementChild; this.at = e.head[0].dataset.at; this.smile = e.mouth[0].innerHTML; this.mood = ''; this.p = this.svg.dataset.pose.split(' ').map(Number); this.t = 0; this.busy = false; this.frame(0, 0);
  }
  feel(m) { if (!this.o || m === this.mood) return; this.mood = m; if (m === 'happy') this.hop = 1.6; this.e.brows[0].setAttribute('transform', m === 'happy' ? 'translate(0 -6)' : ''); this.e.mouth[0].innerHTML = m === 'sad' && this.smile ? '<path d="M83 126Q100 114 117 126" fill="none" stroke="#1E1B4B" stroke-width="5" stroke-linecap="round"/>' : this.smile; }
  /** Draws and shoots. go is called as the arrow leaves the string. */
  shoot(go) { this.t = 0; this.busy = true; this.go = go; this.feel('normal'); }
  rest() { this.t = 0; this.busy = false; this.go = null; this.hop = 0; this.feel('normal'); }
  /** Where the arrow leaves from, on the screen, from -1 to 1 each way. */
  get from() { const r = this.e.fist1[0].getBoundingClientRect(); return { x: (r.left + r.width / 2) / innerWidth * 2 - 1, y: 1 - (r.top + r.height / 2) / innerHeight * 2 }; }
  frame(now, dt) {
    if (!this.o) return; const e = this.e, t = now / 1000, [X, y0, s, sx, sy] = this.p; if (this.busy) this.t += dt * this.rate; this.hop = Math.max(0, this.hop - dt); const q = this.t, gone = q >= GO, put = (n, d) => { for (const g of e[n]) g.setAttribute('d', d); }, n1 = v => v.toFixed(1);
    if (gone && this.go) { const f = this.go; this.go = null; f(); }
    const p = gone ? 0 : soft((q - DRAW) / (HOLD - DRAW)), twang = gone ? Math.exp(-(q - GO) * 9) * Math.sin((q - GO) * 70) * 5 : 0, shake = p > 0.95 ? Math.sin(t * 21) * 0.5 : 0, after = gone ? 1 - soft((q - GO - 0.7) / 0.5) : 0, push = gone ? after : p;
    const ny = y0 + 5 + shake, hx = X + sx + mix(68, 100, push), hy = ny, rest = hx - 20 + twang, nx = gone ? rest : mix(rest, X + 14, p), bend = p * 12 + twang * 0.4, tx = hx - 13 - bend, ty = 88 - p * 8;
    put('bow', `M${n1(tx + 7)} ${n1(hy - ty - 4)}Q${n1(tx - 6)} ${n1(hy - ty + 10)} ${n1(tx + 6)} ${n1(hy - ty + 22)}Q${n1(hx + 22 - bend * 0.3)} ${n1(hy - 40)} ${n1(hx + 1)} ${n1(hy - 14)}V${n1(hy + 14)}Q${n1(hx + 22 - bend * 0.3)} ${n1(hy + 40)} ${n1(tx + 6)} ${n1(hy + ty - 22)}Q${n1(tx - 6)} ${n1(hy + ty - 10)} ${n1(tx + 7)} ${n1(hy + ty + 4)}`);
    put('tips', `M${n1(tx + 7)} ${n1(hy - ty - 4)}L${n1(tx + 2)} ${n1(hy - ty + 4)}M${n1(tx + 7)} ${n1(hy + ty + 4)}L${n1(tx + 2)} ${n1(hy + ty - 4)}`); put('string', `M${n1(tx + 1)} ${n1(hy - ty + 6)}L${n1(nx)} ${n1(ny)}L${n1(tx + 1)} ${n1(hy + ty - 6)}`);
    e.arrow[0].setAttribute('transform', `translate(${n1(nx)} ${n1(ny)})`); e.arrow[0].style.display = gone ? 'none' : ''; e.fist1[0].setAttribute('transform', `translate(${n1(hx)} ${n1(hy)})`);
    put('arm1', `M${X + sx} ${sy}L${n1(hx - 3)} ${n1(hy + 2)}`); put('cuff1', `M${X + sx} ${sy}L${n1(mix(X + sx, hx, 0.34))} ${n1(mix(sy, hy, 0.34))}`);
    // the drawing hand: on the string, then flicked back past the ear, then down again
    const back = gone ? soft((q - GO) / 0.12) * after : 0, low = gone ? 1 - after : 0, gx = gone ? mix(mix(X + 14, X - s * 0.4 - 12, back), rest, low) : nx, gy = gone ? mix(ny + 3 * back, ny, low) : ny, w = gone ? 1 - low : p, ex = mix((X - sx + gx) / 2, X - s - 34, w), ey = mix(Math.max(sy, ny) + 26, ny - 2, w);
    put('arm2', `M${X - sx} ${sy}L${n1(ex)} ${n1(ey)}L${n1(gx)} ${n1(gy)}`); put('cuff2', `M${X - sx} ${sy}L${n1(mix(X - sx, ex, 0.62))} ${n1(mix(sy, ey, 0.62))}`); e.fist2[0].setAttribute('transform', `translate(${n1(gx)} ${n1(gy)})`);
    e.head[0].setAttribute('transform', this.at.replace('|', `rotate(${(this.mood === 'sad' ? 7 + Math.sin(t * 5) * 3 : p > 0.3 && !gone ? 5 * p : Math.sin(t * 1.4) * 1.6).toFixed(2)})`)); this.svg.style.transform = `translateY(${(-7 * Math.abs(Math.sin(this.hop * 7.85)) * Math.min(1, this.hop)).toFixed(2)}%)`;
    this.blink += dt; let k = 1; if (this.blink > this.next) { const z = (this.blink - this.next) / 0.14; k = z < 1 ? Math.max(0.1, Math.abs(1 - 2 * z)) : 1; if (z >= 1) { this.blink = 0; this.next = 2 + Math.random() * 3; } } for (const g of e.eye) g.setAttribute('transform', `translate(0 ${92 * (1 - k)}) scale(1 ${k})`);
  }
}
