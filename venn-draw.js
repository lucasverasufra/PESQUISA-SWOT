// Desenho do diagrama de Venn (COEX ou outra cooperativa no centro), usado pela área ADM.
// Cada ator é um círculo com o nome dentro; o texto quebra em linhas e
// diminui até caber. Os atores não se sobrepõem entre si, só à COEX.
window.VennDraw = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const f1 = v => Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
  const ctx = document.createElement('canvas').getContext('2d');
  const FONT = 'Barlow, Arial, Helvetica, sans-serif';
  const width = (t, fs, fam = FONT) => { ctx.font = `600 ${fs}px ${fam}`; return ctx.measureText(t).width; };

  // Todas as formas de quebrar as palavras em até 4 linhas.
  function splits(words, n) {
    if (n === 1) return [[words.join(' ')]];
    const out = [];
    for (let i = 1; i <= words.length - n + 1; i++)
      for (const rest of splits(words.slice(i), n - 1)) out.push([words.slice(0, i).join(' '), ...rest]);
    return out;
  }

  // Maior fonte (entre max e min) em que o nome cabe dentro do círculo de raio r.
  function fit(name, r, max, min, fam) {
    const words = name.trim().split(/\s+/);
    let best = null;
    for (let n = 1; n <= Math.min(4, words.length); n++) {
      for (const lines of splits(words, n)) {
        for (let fs = max; fs >= min; fs -= .5) {
          const h = lines.length * fs * 1.1, half = h / 2;
          if (half >= r * .9) continue;
          const room = 2 * Math.sqrt(r * r - half * half) * .9;
          if (lines.every(l => width(l, fs, fam) <= room)) { if (!best || fs > best.fs) best = { lines, fs }; break; }
        }
      }
    }
    if (best) return best;
    // Não coube nem no menor tamanho: corta o nome com reticências.
    let t = name.trim();
    while (t.length > 2 && width(t + '…', min, fam) > r * 1.7) t = t.slice(0, -1);
    return { lines: [t + '…'], fs: min };
  }

  // x0,y0,w,h: área do desenho. P: cores. k: escala (1 na tela).
  // fam: fonte usada para medir o texto (no PNG, Arial).
  // center: nome escrito no círculo central (COEX ou a cooperativa).
  // Padrão do diagrama de Venn (DRP): a COEX (ou a cooperativa) é o círculo grande do centro;
  // tamanho do ator = importância; distância = proximidade.
  //   prox. 5 → sobreposto à COEX · prox. 4 → encostado · prox. 3 a 1 → cada vez mais longe.
  // Anéis tracejados em volta da COEX marcam as proximidades 3, 2 e 1: a borda do ator encosta no anel da sua nota.
  function svg(x0, y0, w, h, list, P, k, emptyMsg, fam = FONT, center = 'COEX') {
    const cx = x0 + w / 2, cy = y0 + h / 2, R = Math.min(w, h) / 2 - 4 * k, n = list.length;
    const r0 = R * .27, rA = R * (n > 10 ? .145 : n > 7 ? .165 : .18), rB = rA * .6, gap = 3 * k;
    const RA = i => rB + (i - 1) / 4 * (rA - rB);
    const M = R - r0 - 2 * rA;                                   // maior afastamento (prox. 1)
    const G = (p, r) => p >= 4 ? -(p - 4) * .45 * r : (4 - p) / 3 * M;
    const pos = list.map(a => { const r = RA(a.imp); return { a, r, d: r0 + r + G(a.prox, r) }; });
    // Posição em volta da COEX: os mais próximos ficam intercalados com os mais distantes…
    const order = pos.map((_, i) => i).sort((i, j) => list[j].prox - list[i].prox || list[j].imp - list[i].imp);
    const slots = [...Array(n).keys()].filter(i => i % 2 === 0).concat([...Array(n).keys()].filter(i => i % 2 === 1));
    order.forEach((idx, o) => { pos[idx].t = -Math.PI / 2 + (slots[o] + .5) * 2 * Math.PI / Math.max(n, 1); });
    // …e depois se afastam de lado (só no ângulo, sem mudar a distância) até não se sobreporem.
    for (let it = 0; it < 600; it++) {
      let worst = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const A = pos[i], B = pos[j];
        const dd = Math.hypot(Math.cos(A.t) * A.d - Math.cos(B.t) * B.d, Math.sin(A.t) * A.d - Math.sin(B.t) * B.d), need = A.r + B.r + gap;
        if (dd >= need) continue;
        let dt = B.t - A.t;
        while (dt > Math.PI) dt -= 2 * Math.PI;
        while (dt < -Math.PI) dt += 2 * Math.PI;
        const sg = dt >= 0 ? 1 : -1, step = Math.min(.04, (need - dd) / Math.max(A.d + B.d, 1));
        A.t -= sg * step / 2; B.t += sg * step / 2; worst = Math.max(worst, need - dd);
      }
      if (worst < .5) break;
    }
    for (const q of pos) { q.x = cx + Math.cos(q.t) * q.d; q.y = cy + Math.sin(q.t) * q.d; }
    const rings = [3, 2, 1].map(p => ({ p, rr: r0 + G(p, 0) }));
    let s = rings.map(g => `<circle cx="${cx}" cy="${cy}" r="${g.rr}" fill="none" style="stroke:${P.ring}" stroke-width="${1.2 * k}" stroke-dasharray="${5 * k} ${4 * k}"/>`).join('');
    const C = fit(center, r0, Math.min(26 * k, r0 * .38), 8 * k, fam), clh = C.fs * 1.1, ctop = cy - (C.lines.length - 1) * clh / 2 + C.fs * .35;
    s += `<circle cx="${cx}" cy="${cy}" r="${r0}" style="fill:${P.coex}"/><text text-anchor="middle" font-size="${C.fs}" font-weight="700" style="fill:#fff">${C.lines.map((l, j) => `<tspan x="${cx}" y="${ctop + j * clh}">${esc(l)}</tspan>`).join('')}</text>`;
    for (const q of [...pos].sort((x, y) => y.r - x.r))
      s += `<circle cx="${q.x}" cy="${q.y}" r="${q.r}" style="fill:${P['f' + q.a.rel]};stroke:${P[q.a.rel]}" stroke-width="${2 * k}"/>`;
    for (const q of pos) {
      const { lines, fs } = fit(q.a.name, q.r, 15 * k, 6 * k, fam), lh = fs * 1.1, top = q.y - (lines.length - 1) * lh / 2 + fs * .35;
      s += `<text text-anchor="middle" font-size="${fs}" font-weight="600" style="fill:${P.ink}">${lines.map((l, j) => `<tspan x="${q.x}" y="${top + j * lh}">${esc(l)}</tspan>`).join('')}</text>`;
    }
    // Nome de cada anel no ponto livre mais perto do alto (ou, se não houver, no mais afastado dos atores).
    const fsL = 11.5 * k, wL = fsL * 2.1;
    for (const g of rings) {
      const folga = t => { const x = cx + Math.cos(t) * g.rr, y = cy + Math.sin(t) * g.rr; return Math.min(Infinity, ...pos.map(q => Math.hypot(Math.max(Math.abs(x - q.x) - wL, 0), Math.max(Math.abs(y - q.y) - fsL * .7, 0)) - q.r)); };
      let ang = null, melhor = -Infinity, tMelhor = -Math.PI / 2;
      for (let i = 0; i <= 144; i++) {
        const t = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 72, f = folga(t);
        if (f >= 3 * k) { ang = t; break; }
        if (f > melhor) { melhor = f; tMelhor = t; }
      }
      ang ??= tMelhor;
      const lx = cx + Math.cos(ang) * g.rr, ly = cy + Math.sin(ang) * g.rr + fsL * .35;
      s += `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="${fsL}" font-weight="600" stroke-width="${4 * k}" stroke-linejoin="round" paint-order="stroke" style="fill:${P.mute};stroke:${P.bg}">prox. ${g.p}</text>`;
    }
    if (!n) s += `<text x="${cx}" y="${cy + r0 + 28 * k}" text-anchor="middle" font-size="${14 * k}" style="fill:${P.mute}">${esc(emptyMsg || '')}</text>`;
    return s;
  }

  // Lista de atores ao lado do diagrama, para a imagem de slide.
  function legendSVG(x, y, w, h, list, P, fam = FONT) {
    const row = Math.min(64, h / Math.max(list.length, 1)), fs = Math.min(30, row * .5);
    return list.map((a, i) => {
      const yy = y + i * row + row / 2;
      let nm = a.name.trim();
      while (nm.length > 3 && width(nm, fs, fam) > w - 260) nm = nm.slice(0, -2) + '…';
      return `<circle cx="${x + fs * .45}" cy="${yy}" r="${fs * .45}" fill="${P[a.rel]}"/>`
        + `<text x="${x + fs * 1.4}" y="${yy + fs * .34}" font-size="${fs}" font-weight="600" fill="${P.ink}">${esc(nm)}</text>`
        + `<text x="${x + w}" y="${yy + fs * .34}" text-anchor="end" font-size="${fs * .8}" fill="${P.mute}">imp. ${f1(a.imp)} · prox. ${f1(a.prox)}</text>`;
    }).join('');
  }

  return { svg, legendSVG, f1, esc };
})();
