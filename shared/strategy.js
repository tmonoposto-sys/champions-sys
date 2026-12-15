/* Reglas de neumáticos de Monoposto 7.18, leídas del código del juego.
   Port ES module de guia/publica/logica.cjs: misma lógica y mismos nombres. */
export const FACTOR = { 5: 1, 10: 1, 25: 4, 35: 3, 50: 2, 100: 1 }; // distancia % -> multiplicador de desgaste
export const SETS = { 2: 3, 3: 2, 4: 2, 7: 4, 8: 3 };                 // juegos por piloto
export const MEASURED = 100;                                          // consumo con el que se midió el blando
export const SOFT = 3.16;                                             // % por vuelta del blando, medido
export const DRY = [2, 3, 4];
export const WET_TYRE = { inter: 7, wet: 8 };

export const clampPct = (v, d, lo = 50) => Math.min(150, Math.max(lo, Number(v) || d));

/* % de salud por vuelta de cada compuesto. Solo el blando es medido; el resto sale de la fórmula. */
export function wearRates(cons, diff, dist) {
  const soft = SOFT * (cons / MEASURED) * FACTOR[dist];
  const out = {};
  for (const t of DRY) out[t] = soft * (1 - 0.25 * (t - 2) * diff / 100);
  out[7] = soft * 0.25;  // intermedio: un cuarto del blando
  out[8] = soft * 0.125; // lluvia: un octavo del blando
  return out;
}

export const limitLaps = (wear, floor) => Math.floor((100 - floor) / wear + 1e-9);

/* Tramos de clima. El cambio ocurre al terminar la vuelta changeLap. */
export function segments(laps, start, changeLap, next) {
  const c = Math.round(Number(changeLap));
  if (c >= 1 && c < laps && next && next !== start) {
    return [{ w: start, from: 1, to: c }, { w: next, from: c + 1, to: laps }];
  }
  return [{ w: start, from: 1, to: laps }];
}

function split(total, sequence, limit) {
  const capacity = sequence.reduce((a, t) => a + limit[t], 0);
  const raw = sequence.map((t) => (total * limit[t]) / capacity);
  const len = raw.map(Math.floor);
  let left = total - len.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - len[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => {
    if (left > 0 && len[i] < limit[sequence[i]]) { len[i]++; left--; }
  });
  return len;
}

/* Combinaciones de secos que cubren `laps` vueltas sin bajar de `floor`. */
export function dryOptions(laps, wear, floor) {
  const limit = {};
  for (const t of DRY) limit[t] = limitLaps(wear[t], floor);
  const found = [];
  const build = (seq, size) => {
    if (seq.length === size) {
      const capacity = seq.reduce((a, t) => a + limit[t], 0);
      if (capacity >= laps && DRY.every((t) => seq.filter((x) => x === t).length <= SETS[t])) {
        found.push({ seq, spare: capacity - laps });
      }
      return;
    }
    for (const t of DRY) if (limit[t] > 0 && (!seq.length || t >= seq[seq.length - 1])) build(seq.concat(t), size);
  };
  for (let size = 1; size <= 7; size++) build([], size);
  const usable = found
    .map((p) => {
      const order = [...p.seq].sort((a, b) => b - a); // primero el más duro
      return { order, len: split(laps, order, limit), spare: p.spare };
    })
    .filter((p) => p.len.every((n) => n > 0));
  if (!usable.length) return [];
  const min = Math.min(...usable.map((p) => p.order.length));
  const bySize = (n) => usable.filter((p) => p.order.length === n).sort((a, b) => a.spare - b.spare);
  return bySize(min).slice(0, 3).concat(bySize(min + 1).slice(0, 2));
}

export function wetStints(laps, tyre, wear, floor) {
  const limit = limitLaps(wear[tyre], floor);
  if (limit < 1) return null;
  const count = Math.ceil(laps / limit);
  return split(laps, Array(count).fill(tyre), { [tyre]: limit }).map((n) => ({ t: tyre, len: n }));
}

/* Planes completos: tandas con vuelta de inicio, fin y salud al terminar. */
export function strategy({ laps, wear, floor, segs }) {
  let plans = [{ stints: [], warnings: [] }];
  for (const seg of segs) {
    const length = seg.to - seg.from + 1;
    let choices;
    if (seg.w === "dry") {
      choices = dryOptions(length, wear, floor).map((p) => p.order.map((t, i) => ({ t, len: p.len[i] })));
    } else {
      const stints = wetStints(length, WET_TYRE[seg.w], wear, floor);
      choices = stints ? [stints] : [];
    }
    plans = plans.flatMap((plan) => choices.map((c) => ({ stints: plan.stints.concat(c), warnings: [] })));
  }
  return plans.map((plan) => {
    let lap = 0;
    const used = {};
    const stints = plan.stints.map((s) => {
      used[s.t] = (used[s.t] || 0) + 1;
      const from = lap + 1;
      lap += s.len;
      return { t: s.t, len: s.len, from, to: lap, health: Math.max(0, 100 - s.len * wear[s.t]) };
    });
    const warnings = Object.keys(used).filter((t) => used[t] > SETS[t]).map((t) => ({ t: +t, need: used[t] }));
    return { stints, stops: stints.length - 1, warnings };
  });
}

/* ---------- la IA ---------- */
export function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const roll = (r, a, b) => a + Math.floor(r() * (b - a));

function nextTyre(r, current, lap, laps, stock) {
  let n = roll(r, 0, 20);
  if (current === 2) n = roll(r, 10, 20);
  else if (current === 3) n = 18;
  let c = n < 5 ? 2 : n < 15 ? 3 : 4;
  if (c !== 2 && !stock[c]) c = 2;
  if (c === 2 && !stock[2]) c = stock[3] ? 3 : 4;
  const done = lap / laps;
  if (laps <= 10) { if (lap > 2 && done >= 0.75) c = 2; }
  else if (done >= 0.85) c = 2;
  else if (done >= 0.5 && c === 4) c = roll(r, 0, 10) <= 5 ? 3 : 4;
  else if (done < 0.5 && lap > 2 && n > 5 && current !== 4) c = 4;
  if (!stock[c]) c = [3, 4, 2].find((x) => stock[x] && x !== current) || DRY.reduce((m, x) => (stock[x] > stock[m] ? x : m), 2);
  return c;
}

/* Vueltas en las que entra a boxes un coche de la IA que sale en `position`. */
export function aiCar(r, laps, position, wear, segs) {
  const stock = { ...SETS };
  const weather = (lap) => segs.find((s) => lap >= s.from && lap <= s.to).w;
  let tyre;
  if (weather(1) === "dry") {
    const n = roll(r, 0, 20);
    tyre = n < 5 ? 2 : n < 12 ? 3 : 4;
    if (tyre === 4 && position <= 12) tyre = 3;
  } else tyre = WET_TYRE[weather(1)];
  let limit = roll(r, 40, 60);
  if (tyre === 4 && position > 12) limit -= 10;
  stock[tyre]--;
  let health = 100;
  const pits = [];
  for (let lap = 1; lap <= laps; lap++) {
    const w = weather(lap);
    const extra = w === "dry" && tyre >= 7 ? 2 * wear[2] : 0; // agua en pista seca
    health = Math.max(health - wear[tyre] - extra, 0);
    const left = laps - lap;
    if (segs.length > 1 && lap === segs[1].from) limit = Math.max(health - roll(r, 1, 5), 15);
    if (left === 0 || health > limit || (left <= 2 && health >= 30)) continue;
    let next;
    if (w === "dry") {
      if (!DRY.some((t) => stock[t] > 0)) continue;
      next = nextTyre(r, tyre, lap, laps, stock);
    } else {
      next = WET_TYRE[w];
      if (!stock[next]) continue;
    }
    pits.push(lap);
    tyre = next;
    stock[tyre]--;
    health = 100;
    limit = roll(r, 50, 60);
  }
  return pits;
}

export function aiGroup(laps, wear, segs, front, runs = 4000) {
  const r = seeded(front ? 2026 : 2027);
  const cars = [];
  const count = {};
  for (let i = 0; i < runs; i++) {
    const pits = aiCar(r, laps, front ? roll(r, 1, 13) : roll(r, 13, 23), wear, segs);
    cars.push(pits);
    count[pits.length] = (count[pits.length] || 0) + 1;
  }
  const main = +Object.keys(count).reduce((a, b) => (count[b] > count[a] ? b : a));
  const windows = [];
  for (let k = 0; k < main; k++) {
    const v = cars.filter((c) => c.length === main).map((c) => c[k]).sort((a, b) => a - b);
    windows.push([0.1, 0.5, 0.9].map((q) => v[Math.min(Math.floor(q * v.length), v.length - 1)]));
  }
  return { share: Object.entries(count).map(([k, v]) => [+k, v / cars.length]).filter((x) => x[1] >= 0.005), windows };
}
