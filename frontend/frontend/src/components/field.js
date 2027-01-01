// Draws one dot per customer and moves the dots between layouts.
// Layout 0 is the whole customer base in file order; layouts 1..n stack dots into group columns,
// with the customers who left at the bottom of each column.
const COLUMN_GAP = 0.16; // share of a column's slot left empty

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function sprite(color, radius, ratio) {
  const size = Math.ceil(radius * 2 * ratio) + 2;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.arc(size / 2, size / 2, radius * ratio, 0, Math.PI * 2);
  g.fill();
  return c;
}

export function createField(canvas, points, groups) {
  const ctx = canvas.getContext('2d');
  const styles = getComputedStyle(document.documentElement);
  const colors = { stay: styles.getPropertyValue('--stay').trim(), left: styles.getPropertyValue('--left').trim() };
  const count = points.length;
  const left = points.map((p) => p[0] === '1');
  // A fixed per-dot delay so a column pours rather than sliding as one block.
  const delay = points.map((_, i) => ((i * 2654435761) % 4294967296) / 4294967296);
  const order = [...left.keys()].sort((a, b) => left[a] - left[b]); // red dots are painted last

  let width = 0, height = 0, ratio = 1, layouts = [], dots = {};
  let position = 0, intro = 0;

  function columnLayout({ column, rows }, pitch) {
    const slot = width / rows.length;
    const inner = slot * (1 - COLUMN_GAP);
    const across = Math.max(1, Math.floor(inner / pitch));
    const offset = (slot - across * pitch) / 2;
    const next = rows.map(() => 0);
    const xy = new Float32Array(count * 2);
    const place = (i) => {
      const g = Number(points[i][column]);
      const n = next[g]++;
      xy[i * 2] = g * slot + offset + (n % across + 0.5) * pitch;
      xy[i * 2 + 1] = height - (Math.floor(n / across) + 0.5) * pitch;
    };
    for (let i = 0; i < count; i++) if (left[i]) place(i);
    for (let i = 0; i < count; i++) if (!left[i]) place(i);
    return xy;
  }

  // Largest spacing at which the tallest column in every grouping still fits.
  function fitPitch() {
    for (let pitch = 12; pitch > 1.5; pitch -= 0.1) {
      const fits = groups.every(({ rows }) => {
        const across = Math.floor(((width / rows.length) * (1 - COLUMN_GAP)) / pitch);
        return across > 0 && Math.ceil(Math.max(...rows.map((r) => r.total)) / across) * pitch <= height;
      });
      if (fits) return pitch;
    }
    return 1.5;
  }

  function wholeLayout() {
    const across = Math.ceil(Math.sqrt((count * width) / height));
    const dx = width / across;
    const dy = height / Math.ceil(count / across);
    const xy = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      xy[i * 2] = (i % across + 0.5) * dx;
      xy[i * 2 + 1] = (Math.floor(i / across) + 0.5) * dy;
    }
    return xy;
  }

  function draw() {
    if (!layouts.length) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const from = Math.min(Math.floor(position), layouts.length - 1);
    const to = Math.min(from + 1, layouts.length - 1);
    const t = position - from;
    const a = layouts[from], b = layouts[to];
    for (const i of order) {
      const m = t === 0 ? 0 : ease(clamp(t * 1.5 - delay[i] * 0.5));
      const x = a[i * 2] + (b[i * 2] - a[i * 2]) * m;
      const y = a[i * 2 + 1] + (b[i * 2 + 1] - a[i * 2 + 1]) * m;
      const seen = intro === 1 ? 1 : clamp(intro * 2 - delay[i]);
      if (seen === 0) continue;
      const dot = left[i] ? dots.left : dots.stay;
      ctx.globalAlpha = seen;
      ctx.drawImage(dot, x * ratio - dot.width / 2, y * ratio - dot.height / 2);
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (box.width === width && box.height === height && ratio === Math.min(2, devicePixelRatio)) return;
    width = box.width;
    height = box.height;
    ratio = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const pitch = fitPitch();
    layouts = [wholeLayout(), ...groups.map((g) => columnLayout(g, pitch))];
    dots = { stay: sprite(colors.stay, pitch * 0.39, ratio), left: sprite(colors.left, pitch * 0.43, ratio) };
    draw();
  }

  resize();
  return {
    resize,
    setPosition(value) { if (value !== position) { position = value; draw(); } },
    setIntro(value) { intro = value; draw(); },
  };
}
