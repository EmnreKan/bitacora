// Bro & Bun — ilustraciones originales en SVG, generadas en código (sin imágenes externas, funcionan sin conexión).
// viewBox 0 0 200 220. Los colores son la paleta fija de cada personaje (no cambian con el tema, como una ilustración).
// Bro: brócoli flojo y sarcástico, sudadera y pantuflas. Bun: pan atlético con cinta, tenis y cronómetro.
// Ninguno representa comida «buena» o «mala»: son compañeros, no jueces.
/* eslint-disable */
export type BroOpts = { eyes?: string; mouth?: string; arms?: string; pose?: string; brow?: string | null; extras?: string[] };
export type BunOpts = BroOpts;

const BRO = { out: "#1F3A1C", floret: "#3E8E3A", floretHi: "#67B552", floretDk: "#2F7430", stem: "#D3E9A6", stemSh: "#B9D684",
  hood: "#8B9AFF", hoodSh: "#6E7DE8", slip: "#FFB547", slipRim: "#FFF3DA", cheek: "#F4A28C", mouth: "#6B2A22" };
const BUN = { out: "#5A3410", crust: "#DC8E3C", crustHi: "#EEAE60", crumb: "#F8DDA4", band: "#3563E9", band2: "#FFFFFF",
  shoe: "#FFFFFF", shoeAcc: "#FF914D", sole: "#17233C", seed: "#FFF6DF", cheek: "#F08A6A", mouth: "#5A1E10", tongue: "#F2706A" };

const sw = (c: string, w: number) => `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
// Extremidad con contorno: trazo grueso oscuro + trazo de color encima.
const limb = (d: string, color: string, out: string, w: number) => `<path d="${d}" fill="none" ${sw(out, w + 5)}/><path d="${d}" fill="none" ${sw(color, w)}/>`;
const dot = (x: number, y: number, r: number, fill: string, out?: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${out ? sw(out, 2.5) : ""}/>`;

function eyes(kind: string, xs: number[], y: number, skin: string, out: string, size = 6.5) {
  return xs.map((x, i) => {
    const flip = i ? -1 : 1;
    switch (kind) {
      case "lidded": return `<ellipse cx="${x}" cy="${y}" rx="${size}" ry="${size - 0.5}" fill="#fff" ${sw(out, 2.2)}/>${dot(x, y + 2, size * 0.45, out)}
        <path d="M${x - size - 1} ${y - 0.5} A${size + 1} ${size + 1} 0 0 1 ${x + size + 1} ${y - 0.5} Z" fill="${skin}"/><path d="M${x - size - 1} ${y - 0.5} L${x + size + 1} ${y - 0.5}" ${sw(out, 2.6)}/>`;
      case "closed": return `<path d="M${x - size} ${y} Q${x} ${y + 4.5} ${x + size} ${y}" fill="none" ${sw(out, 2.6)}/>`;
      case "happy": return `<path d="M${x - size} ${y + 2} Q${x} ${y - 6} ${x + size} ${y + 2}" fill="none" ${sw(out, 2.8)}/>`;
      case "wide": return `<circle cx="${x}" cy="${y}" r="${size + 1.5}" fill="#fff" ${sw(out, 2.2)}/>${dot(x, y, size * 0.32, out)}`;
      case "side": return `<ellipse cx="${x}" cy="${y}" rx="${size}" ry="${size}" fill="#fff" ${sw(out, 2.2)}/>${dot(x + 2.6, y - 0.5, size * 0.48, out)}${dot(x + 3.8, y - 2, 1.3, "#fff")}`;
      case "wink": return i ? `<path d="M${x - size} ${y + 1} Q${x} ${y - 5} ${x + size} ${y + 1}" fill="none" ${sw(out, 2.8)}/>` : `<circle cx="${x}" cy="${y}" r="${size}" fill="#fff" ${sw(out, 2.2)}/>${dot(x, y + 0.5, size * 0.5, out)}${dot(x + 1.6, y - 1.6, 1.4, "#fff")}`;
      default: return `<circle cx="${x}" cy="${y}" r="${size}" fill="#fff" ${sw(out, 2.2)}/>${dot(x, y + 0.5, size * 0.5, out)}${dot(x + 1.6 * flip * -1 + 1.6, y - 1.8, 1.4, "#fff")}`;
    }
  }).join("");
}
const sparkle = (x: number, y: number, s: number, c: string) => `<path d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s} Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s} Z" fill="${c}"/>`;
const confetti = () => ([[30, 40, "#FF914D", 20], [168, 34, "#3563E9", -30], [150, 70, "#D8FA54", 40], [44, 78, "#8B9AFF", -15], [178, 110, "#FFB547", 60], [20, 120, "#83B4FF", 10]] as [number, number, string, number][])
  .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="9" height="5" rx="1.5" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join("");

// ------------------------------------------------------------------ BRO
export function bro(o: BroOpts = {}): string {
  const C = BRO; const { eyes: ek = "lidded", mouth = "smirk", arms = "down", pose = "stand", brow = null, extras = [] } = o;
  let s = "";
  if (pose === "sit") s += `<ellipse cx="100" cy="186" rx="78" ry="30" fill="#FF914D" opacity=".9"/><ellipse cx="100" cy="178" rx="62" ry="16" fill="#FFAB74"/>`;
  s += `<ellipse cx="100" cy="208" rx="${pose === "sit" ? 70 : 46}" ry="6" fill="#000" opacity=".12"/>`;
  // piernas y pantuflas
  if (pose === "sit") {
    s += limb("M88 170 L74 188", C.stem, C.out, 11) + limb("M112 170 L126 188", C.stem, C.out, 11);
    s += `<ellipse cx="68" cy="194" rx="15" ry="10" fill="${C.slip}" ${sw(C.out, 2.5)}/><ellipse cx="66" cy="188" rx="10" ry="4.5" fill="${C.slipRim}"/>`;
    s += `<ellipse cx="132" cy="194" rx="15" ry="10" fill="${C.slip}" ${sw(C.out, 2.5)}/><ellipse cx="134" cy="188" rx="10" ry="4.5" fill="${C.slipRim}"/>`;
  } else {
    s += limb("M89 168 L87 192", C.stem, C.out, 11) + limb("M111 168 L113 192", C.stem, C.out, 11);
    s += `<path d="M70 202 Q70 190 86 190 Q98 190 100 202 Z" fill="${C.slip}" ${sw(C.out, 2.5)}/><ellipse cx="85" cy="192" rx="10" ry="4" fill="${C.slipRim}"/>`;
    s += `<path d="M100 202 Q102 190 114 190 Q130 190 130 202 Z" fill="${C.slip}" ${sw(C.out, 2.5)}/><ellipse cx="115" cy="192" rx="10" ry="4" fill="${C.slipRim}"/>`;
  }
  // tallo (cuerpo)
  s += `<path d="M75 82 Q72 130 70 170 L130 170 Q128 130 125 82 Z" fill="${C.stem}" ${sw(C.out, 3)}/>`;
  s += `<path d="M118 90 Q120 120 122 150" fill="none" ${sw(C.stemSh, 5)}/>`;
  // sudadera
  s += `<path d="M64 132 Q66 120 84 119 L116 119 Q134 120 136 132 L140 172 Q100 182 60 172 Z" fill="${C.hood}" ${sw(C.out, 3)}/>`;
  s += `<path d="M82 119 Q100 134 118 119" fill="${C.hoodSh}" ${sw(C.out, 2.5)}/>`;
  s += `<path d="M80 152 Q100 148 120 152 L117 168 Q100 171 83 168 Z" fill="${C.hoodSh}" ${sw(C.out, 2.2)}/>`;
  s += `<path d="M93 128 L91 142 M107 128 L109 142" ${sw("#fff", 2.4)}/>${dot(91, 143, 2.2, "#fff")}${dot(109, 143, 2.2, "#fff")}`;
  // brazos (mangas) y manos
  const A = {
    down: [["M68 134 Q55 150 58 166", [58, 169]], ["M132 134 Q145 150 142 166", [142, 169]]],
    pocket: [["M68 134 Q66 150 84 158", [86, 159]], ["M132 134 Q134 150 116 158", [114, 159]]],
    stretch: [["M68 132 Q50 110 48 86", [47, 81]], ["M132 132 Q150 110 152 86", [153, 81]]],
    wave: [["M68 134 Q55 150 58 166", [58, 169]], ["M132 132 Q152 118 156 96", [157, 91]]],
    thumb: [["M68 134 Q60 152 80 160", [82, 160]], ["M132 134 Q150 140 152 122", [152, 117]]],
    hold: [["M68 134 Q60 152 78 158", [80, 158]], ["M132 134 Q142 150 122 158", [120, 158]]],
  }[arms] as [string, number[]][];
  A.forEach(([d, [hx, hy]]: [string, number[]]) => { s += limb(d, C.hood, C.out, 13) + dot(hx, hy, 6.5, C.stem, C.out); });
  if (arms === "thumb") s += `<path d="M152 112 L152 104" ${sw(C.out, 8.5)}/><path d="M152 112 L152 104" ${sw(C.stem, 4)}/>`;
  // florete (cabeza): contorno común, relleno y brillos
  const F: number[][] = [[66, 70, 24], [100, 52, 30], [134, 70, 24], [80, 40, 19], [120, 40, 19], [100, 80, 24], [56, 52, 14], [144, 52, 14]];
  s += F.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 3}" fill="${C.out}"/>`).join("");
  s += F.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.floret}"/>`).join("");
  s += F.map(([x, y, r]) => `<circle cx="${x - r * 0.28}" cy="${y - r * 0.3}" r="${r * 0.42}" fill="${C.floretHi}" opacity=".85"/>`).join("");
  s += [[84, 62], [112, 66], [96, 34], [130, 56], [70, 50], [104, 84], [82, 88], [122, 84]].map(([x, y]) => dot(x, y, 2.4, C.floretDk)).join("");
  // cara (en el tallo, bajo el florete)
  s += `<path d="M80 92 Q100 100 120 92 L121 118 Q100 124 79 118 Z" fill="${C.stem}"/>`;
  s += `<ellipse cx="80" cy="110" rx="5" ry="3" fill="${C.cheek}" opacity=".7"/><ellipse cx="120" cy="110" rx="5" ry="3" fill="${C.cheek}" opacity=".7"/>`;
  s += eyes(ek, [89, 111], 102, C.stem, C.out, 6);
  if (brow === "flat") s += `<path d="M82 92 L95 93 M105 93 L118 92" ${sw(C.out, 2.6)}/>`;
  if (brow === "raise") s += `<path d="M82 93 L95 94 M105 91 Q111 86 118 89" fill="none" ${sw(C.out, 2.6)}/>`;
  s += {
    smirk: `<path d="M93 114 Q101 118 109 111" fill="none" ${sw(C.out, 2.6)}/>`,
    smile: `<path d="M92 112 Q100 120 108 112" fill="none" ${sw(C.out, 2.6)}/>`,
    yawn: `<ellipse cx="100" cy="115" rx="5.5" ry="6.5" fill="${C.mouth}" ${sw(C.out, 2.2)}/>`,
    o: `<ellipse cx="100" cy="114" rx="3.5" ry="4" fill="${C.mouth}" ${sw(C.out, 2)}/>`,
    flat: `<path d="M94 114 L106 114" ${sw(C.out, 2.6)}/>`,
    grin: `<path d="M91 111 Q100 122 109 111 Z" fill="${C.mouth}" ${sw(C.out, 2.2)}/>`,
  }[mouth] ?? "";
  // accesorios y efectos
  if (extras.includes("glasses")) s += `<rect x="79" y="96" width="19" height="11" rx="5" fill="#17181C"/><rect x="102" y="96" width="19" height="11" rx="5" fill="#17181C"/><path d="M98 100 L102 100" ${sw("#17181C", 2.5)}/><path d="M83 99 L88 99" ${sw("#fff", 1.6)}/>`;
  if (extras.includes("zzz")) s += `<text x="150" y="34" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="20" fill="#8B9AFF">z</text><text x="164" y="20" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="14" fill="#8B9AFF">z</text>`;
  if (extras.includes("mug")) s += `<rect x="108" y="146" width="22" height="22" rx="4" fill="#FFFFFF" ${sw(C.out, 2.5)}/><path d="M130 151 Q139 152 138 159 Q137 165 130 164" fill="none" ${sw(C.out, 2.5)}/><path d="M114 140 Q111 135 115 130 M122 140 Q119 135 123 130" fill="none" ${sw("#B4B7C2", 2)}/>`;
  if (extras.includes("phone")) s += `<rect x="88" y="140" width="24" height="34" rx="5" fill="#17233C" ${sw(C.out, 2.5)}/><rect x="91" y="144" width="18" height="24" rx="2" fill="#83B4FF"/>`;
  if (extras.includes("sparkles")) s += sparkle(36, 30, 8, "#FFB547") + sparkle(170, 128, 6, "#D8FA54") + sparkle(28, 124, 5, "#83B4FF");
  if (extras.includes("question")) s += `<text x="150" y="40" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="30" fill="#3563E9">?</text>`;
  if (extras.includes("bang")) s += `<text x="156" y="40" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="30" fill="#FF914D">!</text>`;
  if (extras.includes("clipboard")) s += `<rect x="86" y="136" width="30" height="38" rx="4" fill="#FFF3DA" ${sw(C.out, 2.5)}/><rect x="94" y="132" width="14" height="7" rx="2" fill="#B4B7C2" ${sw(C.out, 2)}/><path d="M92 150 L110 150 M92 158 L106 158 M92 166 L110 166" ${sw("#8B9AFF", 2.5)}/>`;
  return svg(s);
}

// ------------------------------------------------------------------ BUN
export function bun(o: BunOpts = {}): string {
  const C = BUN; const { eyes: ek = "open", mouth = "grin", arms = "hips", pose = "stand", brow = "determined", extras = [] } = o;
  const lift = pose === "jump" ? -12 : 0;
  let s = `<ellipse cx="100" cy="208" rx="${pose === "jump" ? 34 : 44}" ry="6" fill="#000" opacity=".12"/>`;
  let b = "";
  // piernas y tenis
  const shoe = (x: number, y: number, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip} 1)"><path d="M-12 0 Q-13 -11 0 -11 L6 -9 Q16 -7 17 0 Z" fill="${C.shoe}" ${sw(C.out, 2.4)}/><path d="M-3 -8 L6 -2" ${sw(C.shoeAcc, 3)}/><path d="M-13 0 L18 0" ${sw(C.sole, 4)}/></g>`;
  const L = { stand: [["M88 168 L84 194", [82, 200, -1]], ["M112 168 L116 194", [118, 200, 1]]],
    jump: [["M88 168 Q78 180 84 192", [82, 198, -1]], ["M112 168 Q122 180 116 192", [118, 198, 1]]],
    run: [["M88 168 L70 186", [64, 194, -1]], ["M112 168 Q126 178 134 170", [140, 172, 1]]] }[pose] as [string, number[]][];
  L.forEach(([d, [x, y, f]]: [string, number[]]) => { b += limb(d, C.crust, C.out, 6) + shoe(x, y, f); });
  // brazos
  const A = {
    hips: [["M50 132 Q34 140 46 152", [47, 153]], ["M150 132 Q166 140 154 152", [153, 153]]],
    up: [["M50 128 L30 92", [28, 87]], ["M150 128 L170 92", [172, 87]]],
    run: [["M50 134 L34 156", [32, 160]], ["M150 128 L170 108", [173, 104]]],
    point: [["M50 134 Q36 146 42 160", [42, 163]], ["M150 126 Q170 116 178 100", [180, 96]]],
    thumb: [["M50 134 Q36 146 42 160", [42, 163]], ["M150 128 Q168 122 168 104", [168, 100]]],
    hold: [["M50 134 Q44 150 66 156", [68, 156]], ["M150 134 Q156 150 134 156", [132, 156]]],
    raise: [["M50 132 Q34 140 46 152", [47, 153]], ["M150 128 Q166 112 168 94", [168, 90]]],
  }[arms] as [string, number[]][];
  A.forEach(([d, [hx, hy]]: [string, number[]]) => { b += limb(d, C.crust, C.out, 6) + dot(hx, hy, 6.5, C.crumb, C.out); });
  if (arms === "thumb") b += `<path d="M168 95 L168 86" ${sw(C.out, 8)}/><path d="M168 95 L168 86" ${sw(C.crumb, 3.8)}/>`;
  // cuerpo de pan
  b += `<path d="M44 128 C44 70 156 70 156 128 C156 160 140 173 100 173 C60 173 44 160 44 128 Z" fill="${C.crust}" ${sw(C.out, 3)}/>`;
  b += `<path d="M58 104 C66 86 88 80 104 81" fill="none" ${sw(C.crustHi, 6)}/>`;
  b += `<path d="M52 142 C64 164 136 164 148 142 C148 158 134 168 100 168 C66 168 52 158 52 142 Z" fill="${C.crumb}" opacity=".9"/>`;
  b += [[86, 84, -20], [100, 80, 0], [114, 84, 20], [76, 92, -35], [124, 92, 35], [93, 90, -8], [107, 90, 8]]
    .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="4.4" fill="${C.seed}" transform="rotate(${r} ${x} ${y})"/>`).join("");
  // cinta deportiva
  b += `<path d="M47 110 C66 92 134 92 153 110 L152 121 C132 104 68 104 48 121 Z" fill="${C.band}" ${sw(C.out, 2.6)}/>`;
  b += `<path d="M50 114 C70 98 130 98 150 114" fill="none" ${sw(C.band2, 2.4)}/>`;
  b += `<path d="M152 112 L170 104 L166 116 Z M152 116 L168 126 L158 128 Z" fill="${C.band}" ${sw(C.out, 2.2)}/>`;
  // cara
  b += `<ellipse cx="70" cy="140" rx="6" ry="3.5" fill="${C.cheek}" opacity=".75"/><ellipse cx="130" cy="140" rx="6" ry="3.5" fill="${C.cheek}" opacity=".75"/>`;
  b += eyes(ek, [84, 116], 128, C.crust, C.out, 8.5);
  if (brow === "determined") b += `<path d="M74 113 L92 118 M126 113 L108 118" ${sw(C.out, 3)}/>`;
  if (brow === "up") b += `<path d="M74 114 Q83 109 92 113 M108 113 Q117 109 126 114" fill="none" ${sw(C.out, 3)}/>`;
  b += {
    grin: `<path d="M86 142 Q100 160 114 142 Z" fill="${C.mouth}" ${sw(C.out, 2.4)}/><path d="M93 151 Q100 147 107 151 Q103 156 97 156 Z" fill="${C.tongue}"/>`,
    smile: `<path d="M88 143 Q100 154 112 143" fill="none" ${sw(C.out, 2.8)}/>`,
    o: `<ellipse cx="100" cy="148" rx="5.5" ry="6.5" fill="${C.mouth}" ${sw(C.out, 2.2)}/>`,
    shout: `<path d="M88 141 Q100 166 112 141 Z" fill="${C.mouth}" ${sw(C.out, 2.4)}/><path d="M94 154 Q100 149 106 154 Q102 160 98 160 Z" fill="${C.tongue}"/>`,
  }[mouth] ?? "";
  // accesorios
  if (extras.includes("stopwatch")) b += `<line x1="180" y1="96" x2="180" y2="84" ${sw(C.out, 2.5)}/><circle cx="180" cy="76" r="11" fill="#fff" ${sw(C.out, 2.6)}/><rect x="177" y="61" width="6" height="5" rx="1.5" fill="${C.shoeAcc}" ${sw(C.out, 2)}/><path d="M180 76 L185 71" ${sw(C.out, 2.4)}/>`;
  if (extras.includes("trophy")) b += `<g transform="translate(168 52)"><path d="M-8 4 Q-16 4 -15 12 Q-14 18 -7 18 M8 4 Q16 4 15 12 Q14 18 7 18" fill="none" ${sw(C.out, 2.4)}/><path d="M-12 0 L12 0 L10 16 Q0 26 -10 16 Z" fill="#FFB547" ${sw(C.out, 2.5)}/><rect x="-4" y="22" width="8" height="8" fill="#FFB547" ${sw(C.out, 2)}/><rect x="-11" y="30" width="22" height="7" rx="2" fill="#17233C"/></g>`;
  if (extras.includes("bottle")) b += `<rect x="124" y="136" width="18" height="30" rx="6" fill="#83B4FF" ${sw(C.out, 2.5)}/><rect x="128" y="130" width="10" height="7" rx="2" fill="#17233C"/>`;
  if (extras.includes("flame")) b += `<path d="M100 30 C84 46 80 58 100 70 C120 58 116 46 100 30 Z M100 48 C94 54 94 60 100 64 C106 60 106 54 100 48 Z" fill="#FF914D" fill-rule="evenodd" ${sw(C.out, 2.2)}/>`;
  if (extras.includes("check")) b += `<circle cx="160" cy="58" r="14" fill="#3563E9" ${sw(C.out, 2.4)}/><path d="M153 58 L158 63 L167 53" fill="none" ${sw("#fff", 3.2)}/>`;
  if (extras.includes("motion")) s += `<path d="M14 120 L36 120 M8 136 L32 136 M18 152 L38 152" ${sw("#83B4FF", 3)}/>`;
  if (extras.includes("confetti")) s += confetti();
  if (extras.includes("sparkles")) s += sparkle(30, 40, 8, "#FFB547") + sparkle(174, 140, 6, "#3563E9");
  if (extras.includes("question")) s += `<text x="20" y="60" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="30" fill="#3563E9">?</text>`;
  s += `<g transform="translate(0 ${lift})">${b}</g>`;
  return svg(s);
}
const svg = (inner: string) => `<svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`;

