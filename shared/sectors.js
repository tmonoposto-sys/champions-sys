// Tiempos por sector de la clasificación. Todo se calcula en milisegundos enteros para no perder décimas.

const SECTOR_FORMAT = /^(\d{1,2})\.(\d{3})$/;

// "28.412" → 28412 ms. Cualquier otro formato (coma, dos puntos, sin milésimas) es inválido.
export function parseSector(text) {
  if (typeof text !== 'string') return null;
  const match = SECTOR_FORMAT.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 1000 + Number(match[2]);
}

// Vuelta a partir de los tres sectores: "1:28.453". Null si falta alguno o alguno es inválido.
export function lapFromSectors(s1, s2, s3) {
  const parts = [s1, s2, s3].map(parseSector);
  if (parts.some((value) => value === null)) return null;
  return formatLap(parts[0] + parts[1] + parts[2]);
}

export function formatLap(totalMs) {
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const millis = totalMs % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

// Mejor tiempo de cada sector en la sesión (sin DSQ) y la vuelta ideal que se forma con ellos.
export function sessionBests(entries = []) {
  const valid = entries.filter((entry) => entry.status !== 'DSQ');
  const best = (key) => {
    const values = valid.map((entry) => parseSector(entry[key])).filter((value) => value !== null);
    return values.length ? Math.min(...values) : null;
  };
  const s1 = best('s1');
  const s2 = best('s2');
  const s3 = best('s3');
  const idealLap = s1 !== null && s2 !== null && s3 !== null ? formatLap(s1 + s2 + s3) : null;
  return { s1, s2, s3, idealLap };
}

// Compara dos pilotos sector a sector. deltaMs = cuánto le saca el más rápido al otro.
// cumulativeMs > 0: va delante `a` en el acumulado; < 0: va delante `b`.
export function compareSectors(a, b) {
  let cumulative = 0;
  return ['s1', 's2', 's3'].map((key, index) => {
    const timeA = parseSector(a[key]);
    const timeB = parseSector(b[key]);
    if (timeA === null || timeB === null) {
      return { sector: index + 1, deltaMs: null, faster: 'tie', cumulativeMs: cumulative };
    }
    const diff = timeB - timeA;
    cumulative += diff;
    const faster = diff > 0 ? 'a' : diff < 0 ? 'b' : 'tie';
    return { sector: index + 1, deltaMs: Math.abs(diff), faster, cumulativeMs: cumulative };
  });
}
