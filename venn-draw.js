// Desenho do diagrama de Venn da COEX, usado pela área ADM.
// Cada ator é um círculo com o nome dentro; o texto quebra em linhas e
// diminui até caber, e os círculos são espaçados para não se encostarem.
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
  function svg(x0, y0, w, h, list, P, k, emptyMsg, fam = FONT) {
    const cx = x0 + w / 2, cy = y0 + h / 2, R = Math.min(w, h) / 2 - 6 * k, n = Math.max(list.length, 1);
    const half = Math.sin(Math.PI / Math.max(n, 2)), gap = 5 * k, r0 = R * .14;
    let rA = R * (n > 10 ? .17 : n > 6 ? .2 : .22), dN, dF;
    for (let i = 0; i < 40; i++) {
      dN = Math.max(r0 + rA + gap * 2, (rA + gap) / half);
      dF = R - rA - gap;
      if (dF - dN >= R * .22) break;
      rA *= .95;
    }
    const rB = rA * .62;
    const D = p => dN + (5 - p) / 4 * (dF - dN);
    const RA = i => rB + (i - 1) / 4 * (rA - rB);
    let s = '';
    for (const p of [5, 3, 1]) s += `<circle cx="${cx}" cy="${cy}" r="${D(p)}" fill="none" style="stroke:${P.ring}" stroke-width="${k}" stroke-dasharray="${4 * k} ${4 * k}"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${r0}" style="fill:${P.coex}"/><text x="${cx}" y="${cy + 6 * k}" text-anchor="middle" font-size="${Math.min(18 * k, r0 * .5)}" font-weight="700" style="fill:#fff">COEX</text>`;
    const pos = list.map((a, i) => {
      const t = (-90 + 180 / n + i * 360 / n) * Math.PI / 180, d = D(a.prox);
      return { a, x: cx + Math.cos(t) * d, y: cy + Math.sin(t) * d, r: RA(a.imp) };
    });
    for (const q of pos) {
      s += `<circle cx="${q.x}" cy="${q.y}" r="${q.r}" style="fill:${P[q.a.rel]};stroke:${P[q.a.rel]}" fill-opacity=".2" stroke-width="${2 * k}"/>`;
      const { lines, fs } = fit(q.a.name, q.r, 14 * k, 6 * k, fam), lh = fs * 1.1, top = q.y - (lines.length - 1) * lh / 2 + fs * .35;
      s += `<text text-anchor="middle" font-size="${fs}" font-weight="600" style="fill:${P.ink}">${lines.map((l, j) => `<tspan x="${q.x}" y="${top + j * lh}">${esc(l)}</tspan>`).join('')}</text>`;
    }
    if (!list.length) s += `<text x="${cx}" y="${cy + r0 + 28 * k}" text-anchor="middle" font-size="${14 * k}" style="fill:${P.mute}">${esc(emptyMsg || '')}</text>`;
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
