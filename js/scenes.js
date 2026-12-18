/* Around the World: postcard painter (soft pastel palette).
 * Every week of the semester owns one 400x260 postcard from a different place.
 * The postcards share one sky that moves from sunrise (week 1) through a bright
 * day and a golden sunset to a starry night with fireworks (last week). Their
 * horizons and grounds blend into each other, so the finished semester reads as
 * one long trip around the world.
 */
(function (global) {
  'use strict';

  const W = 400;
  const H = 260;
  let uidCounter = 0;

  // ---------- small helpers ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const groundY = (x) => 206 + 3 * Math.sin(x / 61) + 2 * Math.sin(x / 23 + 1.3);
  const farY = (x) => 184 + 4 * Math.sin(x / 90) + 2 * Math.sin(x / 33 + 0.7);

  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
  function rgb2hex(c) { return '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
  function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
  function keyframe(frames, t) {
    for (let i = 1; i < frames.length; i++) {
      if (t <= frames[i][0]) {
        const [t0, a] = frames[i - 1], [t1, b] = frames[i];
        const u = (t - t0) / (t1 - t0 || 1);
        return typeof a === 'number' ? a + (b - a) * u : mix(a, b, u);
      }
    }
    return frames[frames.length - 1][1];
  }
  // Sunrise, bright day, golden hour, sunset, dusk, night.
  const SKY_TOP = [[0, '#f5a3a8'], [0.12, '#a6c6ee'], [0.45, '#7cb2e8'], [0.62, '#a7bce8'], [0.72, '#f2a487'], [0.8, '#e07a9e'], [0.88, '#6c4a8e'], [1, '#231f4d']];
  const SKY_BOT = [[0, '#ffe1d8'], [0.12, '#f6e6f2'], [0.45, '#e9f1fb'], [0.62, '#f7e7f0'], [0.72, '#ffd9c4'], [0.8, '#f9b6b8'], [0.88, '#d495b9'], [1, '#3f3468']];
  const NIGHT = [[0, 0.05], [0.12, 0], [0.7, 0], [0.8, 0.12], [0.88, 0.3], [1, 0.45]];
  const tOf = (i, weeks) => (weeks > 1 ? i / (weeks - 1) : 0.5);

  function areaPath(fn, x0, x1, bottom, step) {
    step = step || 8;
    let d = `M${f(x0)} ${bottom} L${f(x0)} ${f(fn(x0))}`;
    for (let x = x0 + step; x < x1; x += step) d += ` L${f(x)} ${f(fn(x))}`;
    d += ` L${f(x1)} ${f(fn(x1))} L${f(x1)} ${bottom} Z`;
    return d;
  }
  const poly = (pts, fill, extra) => `<polygon points="${pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ')}" fill="${fill}" ${extra || ''}/>`;
  const rect = (x, y, w, h, fill, extra) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra || ''}/>`;
  const circ = (x, y, r, fill, extra) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${extra || ''}/>`;

  // ---------- reusable props ----------
  function palm(x, y, s, lean) {
    lean = lean || 0;
    const tx = x + lean * 14 * s, ty = y - 52 * s;
    let o = `<path d="M${f(x - 2.5 * s)} ${f(y)} Q${f(x + lean * 4 * s)} ${f(y - 28 * s)} ${f(tx - 1.5 * s)} ${f(ty)} L${f(tx + 1.5 * s)} ${f(ty)} Q${f(x + lean * 4 * s + 4 * s)} ${f(y - 28 * s)} ${f(x + 2.5 * s)} ${f(y)} Z" fill="#8a6a45"/>`;
    for (const a of [-160, -125, -90, -55, -20, 15]) {
      const rad = (a * Math.PI) / 180, ex = tx + Math.cos(rad) * 24 * s, ey = ty + Math.sin(rad) * 14 * s + 10 * s;
      o += `<path d="M${f(tx)} ${f(ty)} Q${f((tx + ex) / 2)} ${f(ty - 9 * s)} ${f(ex)} ${f(ey)} Q${f((tx + ex) / 2)} ${f(ty - 3 * s)} ${f(tx)} ${f(ty)} Z" fill="#3f8a4f"/>`;
    }
    return o;
  }
  function pine(x, y, s, c) {
    c = c || '#2f6b4f';
    let o = rect(x - 2 * s, y - 8 * s, 4 * s, 9 * s, '#6b4a2f');
    for (let i = 0; i < 3; i++) {
      const w = (14 - i * 3.5) * s, bot = y - 6 * s - i * 9 * s, top = y - 26 * s - i * 9 * s;
      o += poly([[x - w, bot], [x + w, bot], [x, top]], c);
    }
    return o;
  }
  function roundTree(x, y, s, c) {
    return rect(x - 2.5 * s, y - 18 * s, 5 * s, 19 * s, '#7a5233') +
      circ(x - 8 * s, y - 24 * s, 10 * s, c) + circ(x + 8 * s, y - 25 * s, 10 * s, c) + circ(x, y - 34 * s, 12 * s, mix(c, '#ffffff', 0.14));
  }
  function blossomTree(x, y, s, c) {
    c = c || '#f6a8c4';
    return rect(x - 2.5 * s, y - 18 * s, 5 * s, 19 * s, '#8a5a4a') +
      circ(x - 8 * s, y - 24 * s, 10 * s, c) + circ(x + 8 * s, y - 25 * s, 10 * s, mix(c, '#ffffff', 0.1)) + circ(x, y - 34 * s, 12 * s, mix(c, '#ffffff', 0.25)) +
      circ(x - 5 * s, y - 36 * s, 2 * s, '#ffffff', 'opacity=".8"') + circ(x + 7 * s, y - 28 * s, 1.8 * s, '#ffffff', 'opacity=".8"') + circ(x - 10 * s, y - 22 * s, 1.6 * s, '#ffffff', 'opacity=".8"');
  }
  function flowerBox(x, y, w) {
    let o = rect(x, y, w, 3, '#8a5a4a');
    for (let k = 0; k < w; k += 3) o += circ(x + 1.5 + k, y - 0.5, 1.6, k % 2 ? '#f27aa0' : '#ffd1dc');
    return o;
  }
  function sparkle(x, y, s, c, dur) {
    return `<path d="M${f(x)} ${f(y - 5 * s)} Q${f(x + 0.8 * s)} ${f(y - 0.8 * s)} ${f(x + 5 * s)} ${f(y)} Q${f(x + 0.8 * s)} ${f(y + 0.8 * s)} ${f(x)} ${f(y + 5 * s)} Q${f(x - 0.8 * s)} ${f(y + 0.8 * s)} ${f(x - 5 * s)} ${f(y)} Q${f(x - 0.8 * s)} ${f(y - 0.8 * s)} ${f(x)} ${f(y - 5 * s)} Z" fill="${c}" opacity=".8"><animate attributeName="opacity" values=".85;.15;.85" dur="${f(dur)}s" repeatCount="indefinite"/></path>`;
  }
  function cypress(x, y, s) {
    return `<ellipse cx="${f(x)}" cy="${f(y - 22 * s)}" rx="${f(6 * s)}" ry="${f(24 * s)}" fill="#2f5e45"/>`;
  }
  function cloud(x, y, s, op) {
    op = op == null ? 0.9 : op;
    return `<g opacity="${op}" fill="#ffffff"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(22 * s)}" ry="${f(8 * s)}"/>` +
      `<ellipse cx="${f(x - 11 * s)}" cy="${f(y - 4 * s)}" rx="${f(12 * s)}" ry="${f(8 * s)}"/>` +
      `<ellipse cx="${f(x + 8 * s)}" cy="${f(y - 8 * s)}" rx="${f(13 * s)}" ry="${f(10 * s)}"/></g>`;
  }
  function windows(x0, y0, x1, y1, dx, dy, w, h, fill, n, r, glow, chance) {
    let b = '', g = '';
    for (let y = y0; y + h <= y1; y += dy) {
      for (let x = x0; x + w <= x1; x += dx) {
        b += rect(x, y, w, h, fill);
        if (glow && r() < (chance == null ? 0.5 : chance)) g += rect(x, y, w, h, '#ffd979', `opacity="${f(0.35 + 0.65 * n)}"`);
      }
    }
    return { b, g };
  }
  function birds(r, count, x0, x1, y0, y1) {
    let o = '';
    for (let k = 0; k < count; k++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = 0.6 + r() * 0.5;
      o += `<path d="M${f(x - 6 * s)} ${f(y)} Q${f(x - 3 * s)} ${f(y - 4 * s)} ${f(x)} ${f(y)} Q${f(x + 3 * s)} ${f(y - 4 * s)} ${f(x + 6 * s)} ${f(y)}" stroke="#3b4256" stroke-width="1.3" fill="none" stroke-linecap="round">` +
        `<animateTransform attributeName="transform" type="translate" values="0,0;8,-3;0,0" dur="${f(4 + r() * 3)}s" repeatCount="indefinite"/></path>`;
    }
    return o;
  }
  function plane(x, y, s, dir) {
    dir = dir || 1;
    const t = `translate(${f(x)},${f(y)}) scale(${f(s * dir)},${f(s)})`;
    return `<g transform="${t}"><path d="M-60 2 L-14 2" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>` +
      `<path d="M-14 0 L12 -2 Q18 -2 18 0 Q18 2 12 2 L-14 2 Z" fill="#f5f7fb"/><path d="M-2 0 L-10 -10 L-5 -10 L6 0 Z" fill="#d5dbe6"/><path d="M-2 2 L-9 9 L-4 9 L5 2 Z" fill="#c4cbd8"/><path d="M-13 0 L-17 -6 L-13 -6 L-9 0 Z" fill="#e2573f"/></g>`;
  }
  function boat(x, y, s, sail) {
    return `<g><path d="M${f(x - 14 * s)} ${f(y)} L${f(x + 14 * s)} ${f(y)} L${f(x + 9 * s)} ${f(y + 5 * s)} L${f(x - 9 * s)} ${f(y + 5 * s)} Z" fill="#7a4a32"/>` +
      `<path d="M${f(x)} ${f(y - 1)} L${f(x)} ${f(y - 24 * s)} L${f(x + 12 * s)} ${f(y - 3 * s)} Z" fill="${sail || '#ffffff'}"/>` +
      `<animateTransform attributeName="transform" type="translate" values="0,0;3,0.6;0,0" dur="5s" repeatCount="indefinite"/></g>`;
  }
  function ripples(r, count, x0, x1, y0, y1, c) {
    let o = '';
    for (let k = 0; k < count; k++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), w = 6 + r() * 14;
      o += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + w)}" y2="${f(y)}" stroke="${c || '#ffffff'}" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>`;
    }
    return o;
  }
  function flowers(r, gy, count, x0, x1, colors) {
    let o = '';
    for (let i = 0; i < count; i++) {
      const x = x0 + r() * (x1 - x0), y = gy(x) + 8 + r() * (H - gy(x) - 12);
      o += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + 6)}" stroke="#3f7d3a" stroke-width="1"/>` + circ(x, y, 2.4, colors[Math.floor(r() * colors.length)]);
    }
    return o;
  }

  // ---------- the postcards ----------
  // ground: the ground colour, far: the distant horizon band, edge: the line along the ground.
  // draw returns { base, glow } in local coordinates (0..400); glow sits above the night shade.
  const THEMES = [
    {
      name: 'Mount Fuji, Japan', ground: '#9fcf86', far: '#9fb4cf', edge: '#86bd71',
      draw({ r, gy }) {
        let b = poly([[90, 196], [200, 86], [310, 196]], '#6e7fae');
        b += poly([[200, 86], [310, 196], [255, 196]], '#5e6e9c');
        b += poly([[172, 114], [200, 86], [228, 114], [218, 109], [210, 118], [200, 108], [190, 118], [182, 109]], '#f8f9fc');
        // torii gate
        b += rect(58, gy(58) - 62, 6, 64, '#d2412d') + rect(102, gy(102) - 62, 6, 64, '#d2412d');
        b += `<path d="M44 ${f(gy(80) - 70)} Q83 ${f(gy(80) - 64)} 122 ${f(gy(80) - 70)} L120 ${f(gy(80) - 62)} Q83 ${f(gy(80) - 57)} 46 ${f(gy(80) - 62)} Z" fill="#c1372a"/>`;
        b += rect(52, gy(80) - 52, 62, 5, '#d2412d');
        // pagoda
        const px = 330, base = gy(330);
        for (let k = 0; k < 5; k++) {
          const y = base - 14 - k * 17, w = 30 - k * 4;
          b += rect(px - w / 2 + 4, y - 3, w - 8, 15, '#f1e3c7');
          b += `<path d="M${f(px - w / 2 - 6)} ${f(y)} Q${f(px)} ${f(y - 9)} ${f(px + w / 2 + 6)} ${f(y)} L${f(px + w / 2 - 2)} ${f(y - 6)} L${f(px - w / 2 + 2)} ${f(y - 6)} Z" fill="#a8432f"/>`;
        }
        b += rect(px - 1, base - 112, 2, 22, '#7a3424');
        b += blossomTree(170, gy(170), 1.0) + blossomTree(250, gy(250), 0.8, '#f9bfd4') + blossomTree(16, gy(16), 0.9);
        b += flowers(r, gy, 24, 0, 400, ['#ffb3cf', '#ffffff', '#ffd1e0']);
        for (let k = 0; k < 10; k++) {
          const x = r() * 400, y = 90 + r() * 90;
          b += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="2" ry="1.3" fill="#ffc9dc"><animateTransform attributeName="transform" type="translate" values="0,0;14,30" dur="${f(5 + r() * 4)}s" repeatCount="indefinite"/></ellipse>`;
        }
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Paris, France', ground: '#a9cf8c', far: '#c3c9d6', edge: '#93bd76',
      draw({ r, gy }) {
        let b = '';
        // Haussmann rows
        for (const [x, w, h] of [[0, 70, 62], [72, 54, 54], [292, 56, 58], [350, 50, 66]]) {
          const y = gy(x + w / 2) + 2;
          b += rect(x, y - h, w, h + 6, '#efe2c8') + poly([[x - 2, y - h], [x + w + 2, y - h], [x + w - 6, y - h - 14], [x + 6, y - h - 14]], '#6f7f92');
          b += windows(x + 6, y - h + 8, x + w - 4, y - 8, 12, 14, 6, 9, '#7d93a8').b;
          for (let wy = y - h + 17; wy < y - 8; wy += 28) b += flowerBox(x + 5, wy, w - 10);
        }
        // café awning
        for (let k = 0; k < 6; k++) b += rect(8 + k * 9, gy(30) - 24, 9, 8, k % 2 ? '#ffffff' : '#c8412f');
        // the tower
        const cx = 200, base = gy(200) + 2;
        const leg = `M${cx - 46} ${f(base)} L${cx - 22} ${f(base - 70)} L${cx - 9} ${f(base - 140)} L${cx - 2} ${f(base - 178)} L${cx + 2} ${f(base - 178)} L${cx + 9} ${f(base - 140)} L${cx + 22} ${f(base - 70)} L${cx + 46} ${f(base)} Z`;
        const arch = `M${cx - 30} ${f(base)} Q${cx} ${f(base - 52)} ${cx + 30} ${f(base)} Z`;
        b += `<path d="${leg} ${arch}" fill="#7a6352" fill-rule="evenodd"/>`;
        b += rect(cx - 27, base - 74, 54, 6, '#5e4a3d') + rect(cx - 13, base - 142, 26, 5, '#5e4a3d') + rect(cx - 0.8, base - 192, 1.6, 15, '#5e4a3d');
        for (let y = base - 66; y > base - 136; y -= 10) b += `<line x1="${f(cx - 22 + (base - 70 - y) * 0.15)}" y1="${f(y)}" x2="${f(cx + 22 - (base - 70 - y) * 0.15)}" y2="${f(y - 8)}" stroke="#5e4a3d" stroke-width=".7"/>`;
        b += blossomTree(150, gy(150), 0.8) + blossomTree(252, gy(252), 0.8, '#f9bcd2');
        b += flowers(r, gy, 30, 0, 400, ['#ff8fb5', '#ffffff', '#ffd1e0', '#c9a7f0']);
        b += birds(r, 3, 240, 360, 40, 80);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Santorini, Greece', ground: '#efe5d3', far: '#2f86c2', edge: '#ddd0b8',
      draw({ r, gy }) {
        let b = `<path d="M0 ${f(gy(0))} L0 104 Q60 96 120 126 Q190 160 250 ${f(gy(250))} Z" fill="#e3d3b4"/>`;
        const houses = [[10, 108, 34, 30], [46, 116, 30, 28], [8, 140, 40, 30], [52, 146, 36, 28], [92, 134, 30, 26], [96, 160, 40, 30], [140, 166, 34, 28], [180, 182, 34, 24], [20, 172, 44, 34], [70, 176, 32, 28]];
        for (const [x, y, w, h] of houses) {
          b += rect(x, y, w, h, '#fbfbf6', 'stroke="#e6e2d6" stroke-width=".8"') + rect(x + w * 0.38, y + h * 0.45, w * 0.24, h * 0.55, '#2a62b0');
        }
        for (const [x, y, rr] of [[60, 116, 12], [118, 134, 10], [160, 166, 9]]) {
          b += `<path d="M${f(x - rr)} ${f(y)} A${rr} ${rr} 0 0 1 ${f(x + rr)} ${f(y)} Z" fill="#2557b0"/>` + rect(x - 0.8, y - rr - 7, 1.6, 7, '#fbfbf6') + rect(x - 3, y - rr - 5, 6, 1.4, '#fbfbf6');
        }
        b += boat(320, 190, 1.1) + boat(372, 186, 0.7, '#f4d8a8');
        b += ripples(r, 10, 230, 400, 186, 198);
        for (let k = 0; k < 4; k++) b += circ(250 + k * 34, gy(250 + k * 34) - 2, 6, '#e85b8c', 'opacity=".8"');
        for (const [x, y, rr] of [[44, 106, 9], [36, 112, 7], [90, 132, 8], [134, 164, 8], [64, 172, 7], [176, 180, 6]]) for (let k = 0; k < 7; k++) b += circ(x + (r() - 0.5) * rr * 1.6, y + (r() - 0.5) * rr, 2.6 + r() * 1.6, ['#e8508c', '#f27aa8', '#d9437c'][k % 3]);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Pyramids of Giza, Egypt', ground: '#e8c68b', far: '#ecd3a0', edge: '#d9b273',
      draw({ r, gy }) {
        let b = '';
        const pyr = (x, base, w, h) => poly([[x - w, base], [x, base - h], [x + w, base]], '#e2b56c') + poly([[x, base - h], [x + w, base], [x + w * 0.25, base]], '#c7974f');
        b += pyr(120, 196, 62, 70) + pyr(240, 198, 92, 122) + pyr(345, 197, 48, 54);
        b += palm(30, gy(30), 1.0, -0.4) + palm(52, gy(52), 0.8, 0.3);
        // camel
        const cx = 170, cy = gy(170);
        b += `<path d="M${cx - 18} ${f(cy - 18)} Q${cx - 12} ${f(cy - 34)} ${cx - 4} ${f(cy - 22)} Q${cx + 2} ${f(cy - 32)} ${cx + 10} ${f(cy - 20)} L${cx + 16} ${f(cy - 30)} L${cx + 22} ${f(cy - 30)} L${cx + 20} ${f(cy - 24)} L${cx + 14} ${f(cy - 16)} L${cx - 18} ${f(cy - 14)} Z" fill="#a8743f"/>`;
        for (const lx of [-15, -9, 6, 12]) b += rect(cx + lx, cy - 15, 2.4, 15, '#a8743f');
        b += birds(r, 2, 280, 380, 50, 80);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Venice, Italy', ground: '#4f9fa6', far: '#d7c7a6', edge: '#7bbcc0',
      draw({ r, n }) {
        let b = '', g = '';
        const cols = ['#e0a35c', '#d26f4f', '#e9c78f', '#c9806e', '#f0d7a8', '#b9614a', '#e7b46d'];
        let x = 0, k = 0;
        while (x < 400) {
          const w = 44 + r() * 20, h = 70 + r() * 50, top = 202 - h, c = cols[k++ % cols.length];
          b += rect(x, top, w, h + 2, c) + rect(x - 2, top - 4, w + 4, 5, mix(c, '#000000', 0.25));
          for (let wy = top + 12; wy < 186; wy += 20) for (let wx = x + 7; wx < x + w - 10; wx += 13) {
            b += `<path d="M${f(wx)} ${f(wy + 11)} L${f(wx)} ${f(wy + 4)} Q${f(wx + 3.5)} ${f(wy)} ${f(wx + 7)} ${f(wy + 4)} L${f(wx + 7)} ${f(wy + 11)} Z" fill="#5d4a3e"/>`;
            if (r() < 0.3) b += flowerBox(wx - 1, wy + 11, 9);
            if (r() < 0.4) g += `<path d="M${f(wx)} ${f(wy + 11)} L${f(wx)} ${f(wy + 4)} Q${f(wx + 3.5)} ${f(wy)} ${f(wx + 7)} ${f(wy + 4)} L${f(wx + 7)} ${f(wy + 11)} Z" fill="#ffd979" opacity="${f(0.3 + 0.7 * n)}"/>`;
          }
          x += w + 1;
        }
        b += rect(0, 200, 400, 8, '#b9a58a');
        for (const px of [60, 74, 300]) {
          b += rect(px, 186, 4, 40, '#ffffff');
          for (let s = 0; s < 4; s++) b += rect(px, 188 + s * 10, 4, 5, '#2d4f8f');
        }
        // gondola
        b += `<g><path d="M130 222 Q200 232 268 214 L274 206 Q264 216 250 218 Q200 226 140 218 Z" fill="#1d1f26"/>` +
          `<rect x="226" y="194" width="5" height="22" fill="#20232c"/><circle cx="228.5" cy="190" r="4" fill="#e6b48a"/><rect x="224" y="183" width="9" height="3" fill="#20232c"/>` +
          `<line x1="236" y1="190" x2="250" y2="232" stroke="#6b4a2f" stroke-width="2"/>` +
          `<animateTransform attributeName="transform" type="translate" values="0,0;-14,0;0,0" dur="9s" repeatCount="indefinite"/></g>`;
        b += ripples(r, 18, 0, 400, 212, 255);
        return { base: b, glow: g };
      },
    },
    {
      name: 'New York City, USA', ground: '#93c57c', far: '#a9b6c9', edge: '#7fb36a',
      draw({ r, gy, n }) {
        let b = '', g = '';
        let x = 0;
        while (x < 400) {
          const w = 22 + r() * 26, h = 50 + r() * 70, top = 200 - h, c = ['#6b7a93', '#7d8aa2', '#5b6984', '#8b96ab'][Math.floor(r() * 4)];
          if (x > 170 && x < 230) { x += 4; continue; }
          b += rect(x, top, w, h + 4, c);
          const win = windows(x + 4, top + 6, x + w - 3, 196, 6, 8, 3, 4, mix(c, '#ffffff', 0.25), n, r, true, 0.3);
          b += win.b; g += win.g;
          x += w + 3;
        }
        // the art-deco tower
        const tx = 200;
        b += rect(tx - 20, 120, 40, 84, '#8a93a8') + rect(tx - 14, 92, 28, 30, '#959eb3') + rect(tx - 9, 70, 18, 24, '#a0a9bd') + rect(tx - 4, 56, 8, 16, '#acb4c6') + rect(tx - 1, 34, 2, 24, '#8a93a8');
        const tw = windows(tx - 16, 126, tx + 16, 200, 6, 9, 2.5, 5, '#c7cfdd', n, r, true, 0.35);
        b += tw.b; g += tw.g;
        b += `<path d="M0 ${f(gy(0) + 6)} L400 ${f(gy(400) + 6)}" stroke="#5f6470" stroke-width="12"/>`;
        // taxi
        b += `<g><rect x="250" y="${f(gy(270) - 4)}" width="34" height="9" rx="3" fill="#f6c21c"/><rect x="257" y="${f(gy(270) - 10)}" width="18" height="7" rx="2" fill="#f6c21c"/><rect x="259" y="${f(gy(270) - 9)}" width="6" height="4" fill="#bfe1f5"/><rect x="267" y="${f(gy(270) - 9)}" width="6" height="4" fill="#bfe1f5"/>` +
          `<circle cx="258" cy="${f(gy(270) + 5)}" r="3.4" fill="#222"/><circle cx="277" cy="${f(gy(270) + 5)}" r="3.4" fill="#222"/>` +
          `<animateTransform attributeName="transform" type="translate" values="-260,0;160,0" dur="11s" repeatCount="indefinite"/></g>`;
        b += blossomTree(30, gy(30) + 16, 0.85) + roundTree(110, gy(110) + 18, 0.7, '#6aa86a') + blossomTree(200, gy(200) + 20, 0.7, '#f9bcd2') + blossomTree(340, gy(340) + 18, 0.85);
        return { base: b, glow: g };
      },
    },
    {
      name: 'The Swiss Alps', ground: '#8fcf7c', far: '#b3c4dc', edge: '#79bd67',
      draw({ r, gy, n }) {
        let b = poly([[0, 190], [70, 100], [120, 150], [170, 70], [215, 120], [250, 190]], '#7d8fb3');
        b += poly([[150, 190], [270, 36], [292, 60], [300, 50], [400, 170], [400, 190]], '#6b7ea6');
        b += poly([[251, 60], [270, 36], [292, 60], [300, 50], [318, 74], [304, 70], [290, 80], [276, 66], [262, 74]], '#f7f9fd');
        b += poly([[158, 86], [170, 70], [184, 88], [176, 84], [168, 92]], '#f7f9fd') + poly([[60, 113], [70, 100], [82, 116], [72, 110]], '#f7f9fd');
        // chalet
        const cx = 112, y = gy(130);
        b += rect(cx, y - 34, 52, 36, '#a86d3e') + poly([[cx - 10, y - 32], [cx + 26, y - 60], [cx + 62, y - 32]], '#7a3f26');
        b += rect(cx + 6, y - 24, 10, 10, '#cfe7f7') + rect(cx + 36, y - 24, 10, 10, '#cfe7f7') + rect(cx + 21, y - 16, 10, 18, '#5e3a22');
        b += rect(cx + 4, y - 13, 14, 4, '#d94f6a') + rect(cx + 34, y - 13, 14, 4, '#d94f6a');
        const g = rect(cx + 6, y - 24, 10, 10, '#ffd979', `opacity="${f(n)}"`) + rect(cx + 36, y - 24, 10, 10, '#ffd979', `opacity="${f(n)}"`);
        for (const [x, s] of [[30, 1.1], [52, 0.9], [210, 1.0], [232, 1.2], [372, 1.0], [352, 0.8]]) b += pine(x, gy(x), s);
        // cow
        const cw = 290, cy = gy(290);
        b += `<rect x="${cw}" y="${f(cy - 16)}" width="24" height="12" rx="4" fill="#ffffff"/><circle cx="${cw + 6}" cy="${f(cy - 11)}" r="3" fill="#3b2f2a"/><circle cx="${cw + 16}" cy="${f(cy - 13)}" r="2.5" fill="#3b2f2a"/><rect x="${cw + 22}" y="${f(cy - 20)}" width="8" height="8" rx="2" fill="#ffffff"/>`;
        for (const lx of [2, 7, 16, 20]) b += rect(cw + lx, cy - 5, 2.2, 6, '#3b2f2a');
        b += flowers(r, gy, 34, 0, 400, ['#ffffff', '#ff8fb5', '#c792ea', '#ffd1e0']);
        return { base: b, glow: g };
      },
    },
    {
      name: 'Marrakech, Morocco', ground: '#e2b08f', far: '#ecc4b0', edge: '#d39a7c',
      draw({ r, gy }) {
        let b = rect(0, 140, 400, 70, '#d98a78');
        for (let x = 0; x < 400; x += 16) b += rect(x, 132, 10, 10, '#d98a78');
        // minaret
        b += rect(300, 50, 40, 100, '#cf7f6c') + rect(296, 46, 48, 8, '#b56a5c') + rect(312, 28, 16, 20, '#cf7f6c') + circ(320, 22, 4, '#e9b949');
        for (let k = 0; k < 3; k++) b += `<path d="M${312} ${70 + k * 26} L312 ${62 + k * 26} Q320 ${54 + k * 26} 328 ${62 + k * 26} L328 ${70 + k * 26} Z" fill="#7a3a24"/>`;
        // horseshoe gate
        b += rect(130, 104, 120, 106, '#e39a86') + rect(126, 98, 128, 10, '#c47d6c');
        b += `<path d="M160 210 L160 160 Q160 128 190 128 Q220 128 220 160 L220 210 Z" fill="#3a2a2a"/>`;
        b += `<path d="M156 210 L156 160 Q156 122 190 122 Q224 122 224 160 L224 210" stroke="#2e7d6e" stroke-width="5" fill="none"/>`;
        for (let k = 0; k < 6; k++) b += rect(138 + k * 18, 110, 8, 8, '#2e7d6e');
        // lanterns
        for (const [x, c] of [[60, '#e9b949'], [92, '#d9573a'], [270, '#e9b949'], [370, '#2e9d8e']]) {
          b += `<line x1="${x}" y1="140" x2="${x}" y2="152" stroke="#5a3a2a"/>` + poly([[x - 6, 158], [x, 150], [x + 6, 158], [x, 172]], c);
        }
        b += palm(30, gy(30), 1.1, 0.2) + palm(380, gy(380), 0.9, -0.3);
        for (let k = 0; k < 16; k++) b += circ(60 + r() * 60, 128 + r() * 16, 2.4 + r() * 1.5, ['#e8508c', '#f27aa8'][k % 2]);
        b += birds(r, 2, 120, 260, 40, 70);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Rice terraces of Bali, Indonesia', ground: '#7fc16a', far: '#6fa88a', edge: '#6aad57',
      draw({ r, gy }) {
        let b = '';
        const shades = ['#6fb35a', '#86c46a', '#5ea54e', '#9ad27a', '#73b85d'];
        for (let k = 0; k < 6; k++) {
          const y = 150 + k * 10;
          b += `<path d="M0 ${y} Q100 ${y - 10 - k * 2} 200 ${y - 2} T400 ${y - 6} L400 ${y + 14} L0 ${y + 14} Z" fill="${shades[k % 5]}"/>`;
          b += `<path d="M0 ${y} Q100 ${y - 10 - k * 2} 200 ${y - 2} T400 ${y - 6}" stroke="#4f8f44" stroke-width="1" fill="none"/>`;
        }
        // split gate
        const gate = (x, dir) => {
          let o = '';
          for (let k = 0; k < 6; k++) {
            const w = 30 - k * 4, y = 200 - k * 18;
            o += rect(dir > 0 ? x : x - w, y - 18, w, 18, k % 2 ? '#5d5248' : '#6b5f54');
          }
          return o;
        };
        b += gate(205, 1) + gate(195, -1) + rect(185, 192, 30, 12, '#8a7a6a');
        b += palm(60, gy(60), 1.2, -0.3) + palm(330, gy(330), 1.1, 0.35) + palm(370, gy(370), 0.8, 0.1);
        for (let k = 0; k < 14; k++) { const x = 10 + r() * 380, y = 212 + r() * 40; for (let a = 0; a < 5; a++) b += `<ellipse cx="${f(x + Math.cos(a * 1.257) * 2.6)}" cy="${f(y + Math.sin(a * 1.257) * 2.6)}" rx="2.4" ry="1.4" transform="rotate(${f(a * 72)} ${f(x + Math.cos(a * 1.257) * 2.6)} ${f(y + Math.sin(a * 1.257) * 2.6)})" fill="${k % 2 ? '#ffffff' : '#ffc2d4'}"/>`; b += circ(x, y, 1.2, '#ffd166'); }
        b += birds(r, 3, 60, 340, 40, 80);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'London, England', ground: '#9ccb84', far: '#b6bccb', edge: '#86b86f',
      draw({ r, gy }) {
        let b = '';
        // clock tower
        const tx = 290;
        b += rect(tx - 16, 74, 32, 132, '#c9a56b') + rect(tx - 19, 64, 38, 12, '#b48f58');
        b += circ(tx, 92, 11, '#f6eed8', 'stroke="#6b5530" stroke-width="2"') + `<line x1="${tx}" y1="92" x2="${tx}" y2="85" stroke="#2a2a2a" stroke-width="1.5"/><line x1="${tx}" y1="92" x2="${tx + 5}" y2="94" stroke="#2a2a2a" stroke-width="1.5"/>`;
        b += poly([[tx - 18, 64], [tx, 26], [tx + 18, 64]], '#5f6b5c') + rect(tx - 0.8, 14, 1.6, 14, '#5f6b5c');
        for (let y = 112; y < 200; y += 14) b += rect(tx - 10, y, 4, 9, '#8f7444') + rect(tx + 6, y, 4, 9, '#8f7444');
        // parliament wing
        b += rect(318, 140, 82, 66, '#c9a56b');
        for (let x = 322; x < 400; x += 12) b += rect(x, 132, 4, 10, '#b48f58') + rect(x + 1, 150, 3, 10, '#8f7444');
        // bus
        b += `<g><rect x="60" y="${f(gy(90) - 40)}" width="70" height="40" rx="5" fill="#d9302c"/>`;
        for (let k = 0; k < 5; k++) b += `<rect x="${64 + k * 13}" y="${f(gy(90) - 36)}" width="10" height="8" fill="#cfe7f7"/><rect x="${64 + k * 13}" y="${f(gy(90) - 20)}" width="10" height="8" fill="#cfe7f7"/>`;
        b += `<rect x="60" y="${f(gy(90) - 25)}" width="70" height="2.5" fill="#f4e4b0"/><circle cx="76" cy="${f(gy(90) + 1)}" r="5" fill="#222"/><circle cx="116" cy="${f(gy(90) + 1)}" r="5" fill="#222"/>` +
          `<animateTransform attributeName="transform" type="translate" values="0,0;30,0;0,0" dur="12s" repeatCount="indefinite"/></g>`;
        // phone box
        b += rect(190, gy(196) - 38, 16, 40, '#d9302c') + rect(188, gy(196) - 41, 20, 4, '#b52623');
        for (let y = 0; y < 3; y++) b += rect(193, gy(196) - 32 + y * 9, 10, 6, '#cfe7f7');
        b += blossomTree(240, gy(240), 0.85) + roundTree(20, gy(20), 0.9, '#6aa86a');
        b += flowers(r, gy, 22, 0, 400, ['#ff8fb5', '#ffffff', '#c9a7f0', '#ffd166']);
        b += cloud(120, 46, 1.1, 0.85) + cloud(200, 30, 0.8, 0.8);
        b += birds(r, 2, 140, 230, 60, 90);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Rio de Janeiro, Brazil', ground: '#efd9a8', far: '#2f8fc0', edge: '#e0c58a',
      draw({ r, gy }) {
        let b = `<path d="M210 190 Q220 110 262 96 Q300 92 312 140 L322 190 Z" fill="#5b7f6a"/><path d="M262 96 Q300 92 312 140 L322 190 L290 190 Q296 130 262 96 Z" fill="#4b6e5a"/>`;
        b += `<path d="M120 190 Q130 150 160 146 Q186 146 196 190 Z" fill="#6a8f76"/>`;
        b += `<path d="M330 190 Q346 150 372 152 Q396 156 400 190 Z" fill="#628a70"/>`;
        b += `<line x1="160" y1="148" x2="262" y2="98" stroke="#3b3b3b" stroke-width=".8"/>` +
          `<g><rect x="205" y="122" width="8" height="6" rx="1.5" fill="#e2573f"/><animateTransform attributeName="transform" type="translate" values="-30,15;30,-15;-30,15" dur="10s" repeatCount="indefinite"/></g>`;
        b += ripples(r, 12, 0, 400, 186, 200);
        // Copacabana wave pavement
        let wave = 'M0 236';
        for (let x = 0; x < 400; x += 20) wave += ` Q${x + 5} 228 ${x + 10} 236 T${x + 20} 236`;
        b += `<path d="M0 230 L400 230 L400 ${H} L0 ${H} Z" fill="#f7f2e6"/><path d="${wave}" stroke="#2a2a2a" stroke-width="4" fill="none"/>`;
        b += palm(40, 230, 1.15, 0.3) + palm(100, 230, 0.95, -0.2) + palm(360, 230, 1.05, -0.3);
        // umbrellas
        for (const [x, c] of [[160, '#e2573f'], [220, '#f3b52d'], [290, '#2f8fc0']]) b += `<line x1="${x}" y1="${f(gy(x) + 4)}" x2="${x}" y2="${f(gy(x) - 16)}" stroke="#6b4a2f" stroke-width="1.5"/><path d="M${x - 14} ${f(gy(x) - 12)} Q${x} ${f(gy(x) - 28)} ${x + 14} ${f(gy(x) - 12)} Z" fill="${c}"/>`;
        b += birds(r, 3, 40, 200, 40, 90);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Taj Mahal, India', ground: '#97c47e', far: '#e7c79b', edge: '#83b26a',
      draw({ r, gy }) {
        const cx = 200, base = 192;
        let b = rect(cx - 110, base - 6, 220, 8, '#efe6dc');
        b += rect(cx - 64, base - 62, 128, 58, '#f7f1ea') + `<path d="M${cx - 16} ${base - 4} L${cx - 16} ${base - 38} Q${cx} ${base - 56} ${cx + 16} ${base - 38} L${cx + 16} ${base - 4} Z" fill="#d9cfc4"/>`;
        for (const dx of [-44, 44]) b += `<path d="M${cx + dx - 8} ${base - 8} L${cx + dx - 8} ${base - 30} Q${cx + dx} ${base - 40} ${cx + dx + 8} ${base - 30} L${cx + dx + 8} ${base - 8} Z" fill="#ddd4c9"/>`;
        b += `<path d="M${cx - 34} ${base - 62} Q${cx - 42} ${base - 104} ${cx} ${base - 122} Q${cx + 42} ${base - 104} ${cx + 34} ${base - 62} Z" fill="#fbf7f2"/>`;
        b += rect(cx - 1, base - 136, 2, 16, '#d6b46a') + circ(cx, base - 136, 2.5, '#d6b46a');
        for (const dx of [-50, 50]) b += `<path d="M${cx + dx - 11} ${base - 62} Q${cx + dx} ${base - 84} ${cx + dx + 11} ${base - 62} Z" fill="#f4eee6"/>`;
        for (const dx of [-100, -82, 82, 100]) {
          const mx = cx + dx;
          b += rect(mx - 4, base - 96, 8, 92, '#f4eee6') + `<path d="M${mx - 6} ${base - 96} Q${mx} ${base - 110} ${mx + 6} ${base - 96} Z" fill="#f4eee6"/>`;
          for (const y of [base - 34, base - 64]) b += rect(mx - 6, y, 12, 3, '#ddd4c9');
        }
        // reflecting pool
        b += rect(cx - 16, base + 4, 32, 70, '#6fb1c9') + `<path d="M${cx - 6} ${base + 10} Q${cx} ${base + 30} ${cx + 6} ${base + 10}" fill="#f7f1ea" opacity=".45"/>`;
        for (const dx of [-30, -60, 30, 60]) for (let y = base + 26; y < H; y += 26) b += cypress(cx + dx, y, 0.6);
        b += flowers(r, gy, 34, 0, 400, ['#ff8fb5', '#ffd1e0', '#f6b26b', '#ffffff']);
        b += birds(r, 3, 250, 380, 40, 80);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Amsterdam, Netherlands', ground: '#8fc677', far: '#b9a7b8', edge: '#79b363',
      draw({ r, gy, n }) {
        let b = '', g = '';
        const cols = ['#9b4a3a', '#2f4a5e', '#7a5a3a', '#4a6a5a', '#b5763d'];
        for (let k = 0; k < 6; k++) {
          const x = 8 + k * 28, w = 26, h = 58 + (k % 3) * 12, y = 198 - h, c = cols[k % 5];
          b += rect(x, y, w, h + 4, c) + poly([[x, y], [x + w / 2, y - 14], [x + w, y]], c) + rect(x + 10, y - 10, 6, 4, mix(c, '#ffffff', 0.6));
          const win = windows(x + 4, y + 6, x + w - 3, 190, 10, 14, 6, 9, '#f3ead8', n, r, true, 0.45);
          b += win.b; g += win.g;
        }
        b += rect(0, 200, 180, 8, '#4f8fa0');
        // windmill
        const mx = 290, my = gy(290);
        b += poly([[mx - 18, my], [mx - 10, my - 70], [mx + 10, my - 70], [mx + 18, my]], '#8a5a3a') + poly([[mx - 13, my - 70], [mx, my - 84], [mx + 13, my - 70]], '#4a3a2a') + rect(mx - 5, my - 18, 10, 18, '#4a3a2a');
        let blades = '';
        for (let k = 0; k < 4; k++) blades += `<g transform="rotate(${k * 90} ${mx} ${my - 72})"><rect x="${mx - 1.5}" y="${my - 128}" width="3" height="56" fill="#5a4030"/><rect x="${mx + 1.5}" y="${my - 124}" width="10" height="44" fill="#f3ead8" stroke="#5a4030" stroke-width=".8"/></g>`;
        b += `<g>${blades}<animateTransform attributeName="transform" type="rotate" from="0 ${mx} ${my - 72}" to="360 ${mx} ${my - 72}" dur="14s" repeatCount="indefinite"/></g>` + circ(mx, my - 72, 3, '#3a2a1a');
        // tulip rows
        const tc = ['#e2405a', '#f3b52d', '#ef7fa8', '#f06b2f'];
        for (let row = 0; row < 4; row++) for (let x = 200 + row * 4; x < 400; x += 9) {
          const y = gy(x) + 12 + row * 11;
          b += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + 6)}" stroke="#3f7d3a"/>` + `<path d="M${f(x - 3)} ${f(y)} L${f(x - 3)} ${f(y - 4)} L${f(x - 1)} ${f(y - 2)} L${f(x)} ${f(y - 5)} L${f(x + 1)} ${f(y - 2)} L${f(x + 3)} ${f(y - 4)} L${f(x + 3)} ${f(y)} Z" fill="${tc[row]}"/>`;
        }
        // bicycle
        const bx = 120, by = gy(120) + 18;
        b += `<g stroke="#2a2a2a" stroke-width="1.6" fill="none"><circle cx="${bx}" cy="${by}" r="8"/><circle cx="${bx + 26}" cy="${by}" r="8"/><path d="M${bx} ${by} L${bx + 10} ${by - 12} L${bx + 22} ${by - 12} L${bx + 26} ${by} M${bx + 10} ${by - 12} L${bx + 14} ${by} L${bx + 22} ${by - 12} M${bx + 8} ${by - 15} L${bx + 12} ${by - 15} M${bx + 22} ${by - 12} L${bx + 21} ${by - 17}"/></g>`;
        return { base: b, glow: g };
      },
    },
    {
      name: 'Machu Picchu, Peru', ground: '#8cbf73', far: '#7f97a0', edge: '#77ab5f',
      draw({ r, gy }) {
        let b = `<path d="M210 196 Q230 120 262 60 Q280 40 296 64 Q330 120 350 196 Z" fill="#4f7a5a"/><path d="M262 60 Q280 40 296 64 Q330 120 350 196 L320 196 Q300 110 262 60 Z" fill="#426b4d"/>`;
        b += `<path d="M0 196 Q40 150 90 140 Q140 136 190 196 Z" fill="#6a8f6e"/>`;
        for (let k = 0; k < 5; k++) {
          const y = 196 - k * 9, x0 = 30 + k * 16, x1 = 230 - k * 10;
          b += rect(x0, y - 9, x1 - x0, 9, k % 2 ? '#8fb87a' : '#7fae6a') + `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#8a8172" stroke-width="2"/>`;
        }
        // stone ruins
        for (const [x, w, h] of [[80, 34, 16], [122, 28, 20], [160, 30, 14]]) {
          const y = 151;
          b += rect(x, y - h, w, h, '#a39b8c') + `<path d="M${x + w / 2 - 4} ${y} L${x + w / 2 - 3} ${y - 10} L${x + w / 2 + 3} ${y - 10} L${x + w / 2 + 4} ${y} Z" fill="#5a5248"/>`;
          for (let yy = y - h + 4; yy < y; yy += 5) b += `<line x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}" stroke="#8a8274" stroke-width=".6"/>`;
        }
        // llama
        const lx = 300, ly = gy(300);
        b += `<path d="M${lx} ${f(ly - 14)} L${lx + 22} ${f(ly - 14)} Q${lx + 26} ${f(ly - 20)} ${lx + 22} ${f(ly - 22)} L${lx + 22} ${f(ly - 38)} L${lx + 28} ${f(ly - 38)} L${lx + 28} ${f(ly - 18)} Q${lx + 28} ${f(ly - 8)} ${lx + 22} ${f(ly - 8)} L${lx} ${f(ly - 8)} Q${lx - 4} ${f(ly - 12)} ${lx} ${f(ly - 14)} Z" fill="#f3ead8"/>`;
        b += poly([[lx + 22, ly - 38], [lx + 23, ly - 44], [lx + 25, ly - 38]], '#f3ead8') + poly([[lx + 26, ly - 38], [lx + 27, ly - 44], [lx + 28, ly - 38]], '#f3ead8');
        for (const dx of [2, 6, 17, 21]) b += rect(lx + dx, ly - 9, 2.2, 10, '#e4d8c2');
        b += cloud(250, 90, 1.2, 0.7) + cloud(120, 60, 0.9, 0.6);
        b += birds(r, 2, 140, 220, 40, 70);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Sydney Harbour, Australia', ground: '#3f7fa3', far: '#5f6f8e', edge: '#6f9fbe',
      draw({ r, n }) {
        let b = '', g = '';
        // bridge
        b += `<path d="M230 196 Q310 96 390 196" stroke="#5a6070" stroke-width="7" fill="none"/><path d="M230 196 Q310 112 390 196" stroke="#5a6070" stroke-width="2" fill="none"/>`;
        for (let x = 246; x < 380; x += 10) {
          const t = (x - 230) / 160, y = 196 - 4 * t * (1 - t) * 100;
          b += `<line x1="${x}" y1="${f(y)}" x2="${x}" y2="172" stroke="#5a6070" stroke-width="1"/>`;
        }
        b += rect(222, 170, 182, 4, '#4a505e') + rect(218, 152, 14, 46, '#8a8478') + rect(388, 152, 14, 46, '#8a8478');
        for (let x = 238; x < 386; x += 12) g += circ(x, 168, 1.6, '#ffe7a0', `opacity="${f(n)}"`);
        // opera house
        b += rect(40, 192, 170, 10, '#d8c9ae');
        const sail = (x, w, h, c) => `<path d="M${x} 192 Q${x + w * 0.1} ${192 - h} ${x + w} ${192 - h * 0.9} Q${x + w * 0.6} ${192 - h * 0.4} ${x + w * 0.9} 192 Z" fill="${c}"/>`;
        b += sail(56, 40, 54, '#f7f4ec') + sail(86, 44, 70, '#ffffff') + sail(118, 40, 58, '#f3efe4') + sail(146, 34, 40, '#f7f4ec') + sail(170, 26, 28, '#efeadd');
        g += rect(60, 186, 140, 4, '#ffd979', `opacity="${f(0.4 + 0.6 * n)}"`);
        // reflections
        for (let k = 0; k < 14; k++) {
          const x = 50 + r() * 330, y = 214 + r() * 38;
          g += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + 8 + r() * 10)}" y2="${f(y)}" stroke="#ffe7a0" stroke-width="1.4" opacity="${f(0.2 + 0.5 * n)}"/>`;
        }
        b += boat(30, 222, 0.9) + ripples(r, 16, 0, 400, 210, 255);
        return { base: b, glow: g };
      },
    },
    {
      name: 'Northern Lights, Iceland', ground: '#e9eef5', far: '#46557a', edge: '#d3dbe7',
      draw({ r, gy, n }) {
        let g = '';
        const ribbon = (y, amp, c, dur, op, ph) => {
          let d = '';
          for (let x = -20; x <= 420; x += 10) d += (d ? ' L' : 'M') + f(x) + ' ' + f(y + amp * Math.sin(x / 70 + ph) + amp * 0.4 * Math.sin(x / 31 + ph * 2));
          return `<path d="${d}" stroke="${c}" stroke-width="14" fill="none" stroke-linecap="round" opacity="${f(op * (0.4 + 0.6 * n))}"><animateTransform attributeName="transform" type="translate" values="0,0;-16,3;0,0" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="opacity" values="${f(op)};${f(op * 0.45)};${f(op)}" dur="${dur * 0.8}s" repeatCount="indefinite"/></path>` +
            `<path d="${d}" stroke="${c}" stroke-width="34" fill="none" opacity="${f(op * 0.25 * (0.4 + 0.6 * n))}"/>`;
        };
        g += ribbon(62, 16, '#5ef2a4', 9, 0.45, 0) + ribbon(86, 10, '#ff9ec4', 11, 0.35, 2) + ribbon(40, 9, '#c4a0ff', 13, 0.32, 4);
        let b = poly([[0, 196], [60, 130], [100, 160], [150, 110], [210, 196]], '#3c4a6e') + poly([[180, 196], [270, 120], [320, 150], [370, 116], [400, 140], [400, 196]], '#34405f');
        b += poly([[138, 122], [150, 110], [163, 126], [152, 122]], '#e9eef5') + poly([[258, 130], [270, 120], [282, 132], [270, 128]], '#e9eef5') + poly([[360, 124], [370, 116], [380, 126]], '#e9eef5');
        // cabin
        const cx = 120, y = gy(140);
        b += rect(cx, y - 26, 44, 28, '#b8332e') + poly([[cx - 6, y - 24], [cx + 22, y - 44], [cx + 50, y - 24]], '#f3f6fa') + rect(cx + 8, y - 18, 10, 9, '#3a2020') + rect(cx + 26, y - 18, 10, 9, '#3a2020');
        g += rect(cx + 8, y - 18, 10, 9, '#ffd979', `opacity="${f(0.5 + 0.5 * n)}"`) + rect(cx + 26, y - 18, 10, 9, '#ffd979', `opacity="${f(0.5 + 0.5 * n)}"`);
        for (const [x, s] of [[40, 0.9], [62, 1.1], [300, 1.0], [330, 0.8], [360, 1.1]]) b += pine(x, gy(x), s, '#2c4a44');
        return { base: b, glow: g };
      },
    },
  ];
  const FINALE = {
    name: 'Fireworks over Hong Kong Harbour', ground: '#1f3a5c', far: '#2a3150', edge: '#36557a',
    draw({ r, n }) {
      let b = '', g = '';
      let x = 0;
      while (x < 400) {
        const w = 18 + r() * 22, h = 40 + r() * 100, y = 200;
        const c = ['#2b2f4a', '#363b5c', '#23263f', '#30355a'][Math.floor(r() * 4)];
        b += rect(x, y - h, w, h + 4, c);
        if (r() < 0.25) b += rect(x + w / 2 - 0.6, y - h - 10, 1.2, 10, c);
        for (let wy = y - h + 6; wy < y - 4; wy += 8) for (let wx = x + 3; wx < x + w - 4; wx += 6) if (r() < 0.45) g += rect(wx, wy, 3, 4, ['#ffd979', '#9fe3ff', '#ffb3d1'][Math.floor(r() * 3)], `opacity="${f(0.4 + 0.6 * n)}"`);
        x += w + 2;
      }
      for (let k = 0; k < 30; k++) {
        const rx = r() * 400, ry = 212 + r() * 44;
        g += `<line x1="${f(rx)}" y1="${f(ry)}" x2="${f(rx + 6 + r() * 12)}" y2="${f(ry)}" stroke="${['#ffd979', '#9fe3ff', '#ffb3d1'][k % 3]}" stroke-width="1.4" opacity=".5"/>`;
      }
      const burst = (cx, cy, rad, c, begin) => {
        let o = `<g opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.1;.45;.7;1" dur="3s" begin="${begin}s" repeatCount="indefinite"/>`;
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; o += `<line x1="${f(cx + Math.cos(a) * rad * 0.25)}" y1="${f(cy + Math.sin(a) * rad * 0.25)}" x2="${f(cx + Math.cos(a) * rad)}" y2="${f(cy + Math.sin(a) * rad)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/><circle cx="${f(cx + Math.cos(a) * rad * 1.12)}" cy="${f(cy + Math.sin(a) * rad * 1.12)}" r="1.6" fill="${c}"/>`; }
        return o + '</g>';
      };
      g += burst(90, 56, 30, '#ff8fb5', 0) + burst(210, 40, 38, '#ffd166', 0.8) + burst(320, 66, 28, '#c4a0ff', 1.6) + burst(150, 96, 20, '#ffc2d4', 2.2) + burst(370, 32, 18, '#ffffff', 1.2);
      return { base: b, glow: g };
    },
  };

  function themeFor(i, weeks) {
    if (i === weeks - 1 && weeks > 1) return FINALE;
    return THEMES[i % THEMES.length];
  }

  // Split a week's postcard into pieces and deal them out to the week's tasks.
  // Task k (0..n-1) always owns the same cells, so ticking it uncovers the same spot.
  function tiles(weekIdx, n, seed) {
    if (n <= 0) return [];
    const cols = Math.max(1, Math.ceil(Math.sqrt((n * W) / H)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const cw = W / cols, ch = H / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: weekIdx * W + c * cw, y: r * ch, w: cw, h: ch });
    const rng = mulberry32((seed || 7) * 31 + weekIdx * 101 + n);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    cells.forEach((cell, k) => { cell.owner = Math.floor((k * n) / cells.length); });
    return cells;
  }

  /* render(o)
   *  o.weeks   total weeks in the semester
   *  o.from,o.to  week indexes (0-based, inclusive) to draw
   *  o.reveal(i) -> { mode:'full' } | { mode:'tiles', cells, revealed:Set<owner>, labels:[string] } | { mode:'hidden', label }
   *  o.flash   optional list of cells to flash (just uncovered)
   *  o.seed    number for stable randomness
   */
  function render(o) {
    const id = 'atw' + ++uidCounter;
    const weeks = o.weeks, from = o.from, to = o.to;
    const x0 = from * W, x1 = (to + 1) * W, total = weeks * W, wv = x1 - x0;
    const seed = o.seed || 7;
    const panorama = to > from;

    const stops = (fn) => {
      let s = '';
      for (let i = 0; i < weeks; i++) s += `<stop offset="${((i + 0.5) / weeks).toFixed(4)}" ${fn(tOf(i, weeks))}/>`;
      return s;
    };
    const hg = (name, fn) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${total}" y2="0">${stops(fn)}</linearGradient>`;
    // Theme colours stay flat inside each postcard and blend across the borders.
    const themeGrad = (name, key, night) => {
      let s = '';
      for (let i = 0; i < weeks; i++) {
        const c = mix(themeFor(i, weeks)[key], '#141a33', night ? keyframe(NIGHT, tOf(i, weeks)) * 0.6 : 0);
        s += `<stop offset="${((i + 0.1) / weeks).toFixed(4)}" stop-color="${c}"/><stop offset="${((i + 0.9) / weeks).toFixed(4)}" stop-color="${c}"/>`;
      }
      return `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${total}" y2="0">${s}</linearGradient>`;
    };
    let defs = hg('top', (t) => `stop-color="${keyframe(SKY_TOP, t)}"`) +
      hg('bot', (t) => `stop-color="${keyframe(SKY_BOT, t)}"`) +
      hg('ngt', (t) => `stop-color="#141a33" stop-opacity="${keyframe(NIGHT, t).toFixed(3)}"`) +
      themeGrad('far', 'far') + themeGrad('gnd', 'ground') + themeGrad('edg', 'edge') +
      `<linearGradient id="${id}vf" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="190"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
      `<mask id="${id}vm" maskUnits="userSpaceOnUse" x="${x0}" y="0" width="${wv}" height="${H}"><rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}vf)"/></mask>` +
      `<radialGradient id="${id}sun"><stop offset="0" stop-color="#fff7d6"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>`;

    let scene = `<rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}top)"/><rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}bot)" mask="url(#${id}vm)"/>`;

    // sun / moon
    const sunAt = (gx, t) => {
      const u = Math.min(t / 0.82, 1);
      const y = 140 - 100 * Math.sin(Math.PI * u);
      return `<circle cx="${f(gx)}" cy="${f(y)}" r="34" fill="url(#${id}sun)"/><circle cx="${f(gx)}" cy="${f(y)}" r="14" fill="${mix('#ff9f4a', '#fff6c9', Math.sin(Math.PI * u))}"/>`;
    };
    const moonAt = (gx, y, op) => `<g opacity="${f(op)}"><circle cx="${f(gx)}" cy="${y}" r="22" fill="#f4f1de" opacity=".15"/><circle cx="${f(gx)}" cy="${y}" r="12" fill="#f4f1de"/><circle cx="${f(gx - 4)}" cy="${y - 3}" r="2.5" fill="#dcd7bd"/><circle cx="${f(gx + 4)}" cy="${y + 4}" r="1.8" fill="#dcd7bd"/></g>`;
    let late = '';
    if (!panorama) {
      const t = tOf(from, weeks);
      if (t < 0.84) scene += sunAt(x0 + 240 + 100 * t, t);
      else late += moonAt(x0 + 330, 40, Math.min(1, (t - 0.8) / 0.12));
    } else {
      const si = Math.round(0.74 * (weeks - 1));
      if (si >= from && si <= to) scene += sunAt(si * W + 200, tOf(si, weeks));
      const mi = weeks - 2 >= 0 ? weeks - 2 : 0;
      if (mi >= from && mi <= to && tOf(mi, weeks) > 0.84) late += moonAt(mi * W + 330, 40, 1);
    }

    // stars
    for (let i = from; i <= to; i++) {
      const t = tOf(i, weeks);
      if (t <= 0.8) continue;
      const r = mulberry32(seed * 13 + i * 7);
      const op = Math.min(1, (t - 0.8) / 0.15);
      for (let k = 0; k < 22; k++) {
        const sx = i * W + r() * W, sy = 6 + r() * 70, sr = 0.6 + r() * 1.1;
        late += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(sr)}" fill="#ffffff" opacity="${f(op * (0.5 + r() * 0.5))}">${k % 5 === 0 ? `<animate attributeName="opacity" values="${f(op)};${f(op * 0.2)};${f(op)}" dur="${f(2 + r() * 2)}s" repeatCount="indefinite"/>` : ''}</circle>`;
      }
    }

    scene += `<path d="${areaPath(farY, x0 - 2, x1 + 2, H, 8)}" fill="url(#${id}far)"/>`;
    let ln = `M${f(x0 - 2)} ${f(groundY(x0 - 2))}`;
    for (let x = x0 + 4; x <= x1 + 2; x += 6) ln += ` L${f(x)} ${f(groundY(x))}`;
    const fg = `<path d="${areaPath(groundY, x0 - 2, x1 + 2, H, 6)}" fill="url(#${id}gnd)"/><path d="${ln}" stroke="url(#${id}edg)" stroke-width="2" fill="none"/>`;

    let glow = '', mid = '';
    for (let i = from; i <= to; i++) {
      const t = tOf(i, weeks);
      const theme = themeFor(i, weeks);
      const gx = i * W;
      const res = theme.draw({
        r: mulberry32(seed + i * 997),
        gy: (x) => groundY(gx + x),
        t,
        n: Math.min(1, keyframe(NIGHT, t) / 0.5),
      });
      mid += `<g transform="translate(${gx},0)">${res.base}</g>`;
      if (i % 3 === 1 && t < 0.8) {
        const pr = mulberry32(seed * 5 + i * 17), py = 30 + pr() * 30, px = gx + 120 + pr() * 160;
        late += `<g>${plane(px, py, 0.7, 1)}<animateTransform attributeName="transform" type="translate" values="-30,4;30,-4" dur="14s" repeatCount="indefinite"/></g>`;
      }
      if (t < 0.8) {
        const sr = mulberry32(seed * 11 + i * 23);
        for (let k = 0; k < 3; k++) late += sparkle(gx + 20 + sr() * 360, 14 + sr() * 70, 0.6 + sr() * 0.6, ['#ffffff', '#ffd1dc', '#fff2c4'][k], 2.5 + sr() * 2.5);
      }
      if (res.glow) glow += `<g transform="translate(${gx},0)">${res.glow}</g>`;
    }
    // ground goes under each postcard's props but over the horizon band
    scene += fg + mid;
    scene += `<rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}ngt)"/>` + late + glow;

    // ---- reveal ----
    let under = '', maskBody = '', over = '', allFull = true;
    for (let i = from; i <= to; i++) {
      const rv = o.reveal ? o.reveal(i) : { mode: 'full' };
      const gx = i * W;
      if (rv.mode === 'full') { maskBody += `<rect x="${gx - 0.5}" y="0" width="${W + 1}" height="${H}" fill="#fff"/>`; continue; }
      allFull = false;
      under += `<rect x="${gx}" y="0" width="${W}" height="${H}" fill="#fbe5e6" class="pc-bg"/>`;
      if (rv.mode === 'hidden') {
        under += `<text x="${gx + W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="44" fill="#eaaab8" class="pc-mark">&#9992;</text>`;
        if (rv.label) under += `<text x="${gx + W / 2}" y="${H / 2 + 44}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" fill="#c0718a" class="pc-label">${rv.label}</text>`;
        continue;
      }
      const tr = mulberry32(seed + i * 3);
      for (const c of rv.cells) {
        if (rv.revealed.has(c.owner)) {
          maskBody += `<rect x="${f(c.x - 0.5)}" y="${f(c.y - 0.5)}" width="${f(c.w + 1)}" height="${f(c.h + 1)}" fill="#fff"/>`;
        } else {
          const tone = mix('#fdf0f0', '#f8dde1', tr());
          under += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="${tone}" stroke="#efc3ca" stroke-width="1.5" stroke-dasharray="5 3" class="pc-tile"/>`;
          if (c.w > 34 && c.h > 30) under += `<text x="${f(c.x + c.w / 2)}" y="${f(c.y + c.h / 2 + 7)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${f(Math.min(22, c.h / 3))}" fill="#eaaab8" class="pc-mark">&#9992;</text>`;
          if (rv.labels && rv.labels[c.owner]) over += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="transparent"><title>${rv.labels[c.owner]}</title></rect>`;
        }
      }
    }
    if (o.flash && o.flash.length) {
      for (const c of o.flash) over += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="#ffffff" opacity="0"><animate attributeName="opacity" values="0.95;0" dur="1.1s" fill="freeze"/></rect>`;
    }

    let content;
    if (allFull) content = scene;
    else {
      defs += `<mask id="${id}rv" maskUnits="userSpaceOnUse" x="${x0}" y="0" width="${wv}" height="${H}">${maskBody}</mask>`;
      content = under + `<g mask="url(#${id}rv)">${scene}</g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} 0 ${wv} ${H}" class="${o.className || ''}" role="img" aria-label="${o.ariaLabel || 'Semester picture'}"><defs>${defs}</defs>${content}${over}</svg>`;
  }

  global.PBPScenes = { W, H, render, tiles, themeName: (i, weeks) => themeFor(i, weeks).name };
})(window);
