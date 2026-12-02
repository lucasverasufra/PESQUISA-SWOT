// Desenho do diagrama de Venn da COEX, usado por venn-coex.html e adm.html.
// Cada ator vira um círculo numerado; os nomes ficam na legenda, fora do desenho,
// para nunca se sobreporem.
window.VennDraw = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const f1 = v => Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');

  // x0,y0,w,h: área do desenho. P: cores. k: escala (1 na tela).
  function svg(x0, y0, w, h, list, P, k, emptyMsg) {
    const cx = x0 + w / 2, cy = y0 + h / 2, R = Math.min(w, h) / 2 - 6 * k, n = Math.max(list.length, 1);
    const half = Math.sin(Math.PI / Math.max(n, 2)), gap = 4 * k, r0 = R * .17;
    // Raio máximo dos círculos: diminui até que vizinhos e a COEX não se encostem.
    let rA = R * (n > 8 ? .13 : n > 5 ? .15 : .17), dN, dF;
    for (let i = 0; i < 30; i++) {
      dN = Math.max(r0 + rA + gap * 2, (rA + gap) / half);
      dF = R - rA - gap;
      if (dF - dN >= R * .3) break;
      rA *= .92;
    }
    const rB = rA * .4;
    const D = p => dN + (5 - p) / 4 * (dF - dN);
    const RA = i => rB + (i - 1) / 4 * (rA - rB);
    let s = '';
    for (const p of [5, 3, 1]) s += `<circle cx="${cx}" cy="${cy}" r="${D(p)}" fill="none" style="stroke:${P.ring}" stroke-width="${k}" stroke-dasharray="${4 * k} ${4 * k}"/>`;
    const lab = (p, t) => `<text x="${cx}" y="${cy - D(p) - 4 * k}" text-anchor="middle" font-size="${11 * k}" style="fill:${P.mute}">${t}</text>`;
    s += lab(3, 'prox. 3') + lab(1, 'prox. 1');
    s += `<circle cx="${cx}" cy="${cy}" r="${r0}" style="fill:${P.coex}"/><text x="${cx}" y="${cy + 6 * k}" text-anchor="middle" font-size="${Math.min(18 * k, r0 * .55)}" font-weight="700" style="fill:#fff;stroke:none">COEX</text>`;
    const pos = list.map((a, i) => {
      const t = (-90 + 180 / n + i * 360 / n) * Math.PI / 180, d = D(a.prox);
      return { a, i, x: cx + Math.cos(t) * d, y: cy + Math.sin(t) * d, r: RA(a.imp) };
    });
    for (const q of [...pos].sort((x, y) => y.r - x.r))
      s += `<circle cx="${q.x}" cy="${q.y}" r="${q.r}" style="fill:${P[q.a.rel]};stroke:${P[q.a.rel]}" fill-opacity=".22" stroke-width="${2 * k}"/>`;
    const rb = 10 * k;
    for (const q of pos)
      s += `<circle cx="${q.x}" cy="${q.y}" r="${rb}" style="fill:${P[q.a.rel]}"/><text x="${q.x}" y="${q.y + 4.5 * k}" text-anchor="middle" font-size="${12.5 * k}" font-weight="700" style="fill:#fff;stroke:none">${q.i + 1}</text>`;
    if (!list.length) s += `<text x="${cx}" y="${cy + r0 + 28 * k}" text-anchor="middle" font-size="${14 * k}" style="fill:${P.mute}">${esc(emptyMsg || '')}</text>`;
    return s;
  }

  // Legenda em HTML: número, nome e notas de cada ator, na mesma ordem do desenho.
  function legend(list) {
    return list.map((a, i) => `<li><i class="num" style="background:var(--${a.rel === 'a' ? 'leaf' : a.rel === 'r' ? 'earth' : 'neu'})">${i + 1}</i><span><b>${esc(a.name)}</b><small>imp. ${f1(a.imp)} · prox. ${f1(a.prox)}</small></span></li>`).join('');
  }

  // Legenda dentro de uma imagem SVG (para o PNG de slide).
  function legendSVG(x, y, w, h, list, P, k) {
    const n = list.length, row = Math.min(64 * k / 1.8, h / Math.max(n, 1));
    const fs = Math.min(30, row * .5), max = Math.floor(w / (fs * .52)) - 6;
    return list.map((a, i) => {
      const yy = y + i * row + row / 2, nm = a.name.length > max ? a.name.slice(0, max - 1) + '…' : a.name;
      return `<circle cx="${x + fs * .7}" cy="${yy}" r="${fs * .7}" fill="${P[a.rel]}"/><text x="${x + fs * .7}" y="${yy + fs * .34}" text-anchor="middle" font-size="${fs * .9}" font-weight="700" fill="#fff">${i + 1}</text>`
        + `<text x="${x + fs * 2}" y="${yy + fs * .34}" font-size="${fs}" font-weight="600" fill="${P.ink}">${esc(nm)}</text>`
        + `<text x="${x + w}" y="${yy + fs * .34}" text-anchor="end" font-size="${fs * .8}" fill="${P.mute}">imp. ${f1(a.imp)} · prox. ${f1(a.prox)}</text>`;
    }).join('');
  }

  return { svg, legend, legendSVG, f1, esc };
})();
