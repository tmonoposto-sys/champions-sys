// Guía y calculadora de configuración de Monoposto: parte pura (datos y cálculo).
// Sin DOM, sin localStorage y sin location: lo usan el frontend y las pruebas con node:test.
// Portado de guia/publica/conf.js. Rangos y nombres comprobados en las pantallas del juego 7.18.

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function clampSetting(v, s) {
  return Math.min(s.max, Math.max(s.min, v));
}

/* Valores internos del juego. En pantalla: (valor + off) x 100, redondeado.
   off = -0.5 en el garaje (de -50 a +50) y +1 en los ajustes eléctricos y el rebufo. */
export function G(s, v) {
  return s.opts ? Math.round(Number(v)) : Math.round((Number(v) + (s.off || 0)) * 100);
}

export function fromG(s, n) {
  return clampSetting(s.opts ? Math.round(Number(n)) : Number(n) / 100 - (s.off || 0), s);
}

function sign(s, n) {
  return s.off === -0.5 && n > 0 ? `+${n}` : String(n);
}

export function show(s, v) {
  return s.opts ? s.opts[G(s, v)] : sign(s, G(s, v));
}

/* src: "juego" = efecto leído en el código; "parcial" = se sabe qué toca, no cuánto. */
export const SETTINGS = [
  // configuración del coche, antes de cada sesión
  { id: "wing", where: "Configuración del coche", name: "Alerón", ui: "Wings Setup", min: 0, max: 1, def: 0.5, off: -0.5, step: 5, ends: ["Speed", "Grip"], car: true, src: "juego",
    up: "Hacia Grip: más apoyo en curva y menos velocidad punta.", down: "Hacia Speed: más velocidad punta y menos apoyo en curva.",
    note: "De -50 a +50 la velocidad máxima baja 16 unidades. En la era 2026 se mueve de 5 en 5." },
  { id: "brake", where: "Configuración del coche", name: "Balance de frenos", ui: "Brake Balance", min: 0, max: 1, def: 0.5, off: -0.5, step: 5, ends: ["Front", "Rear"], car: true, src: "juego",
    up: "Hacia Rear: más freno detrás; el coche gira más al frenar, pero puede cruzarse.", down: "Hacia Front: más freno delante; más estable, pero tiende a irse de frente.",
    note: "0 reparte por igual. En la era 2026 se mueve de 5 en 5." },
  { id: "aero", where: "Configuración del coche", name: "Balance aerodinámico", ui: "Aero Balance", min: 0, max: 1, def: 0.5, off: -0.5, step: 5, ends: ["Front", "Rear"], car: true, src: "juego",
    up: "Hacia Rear: quita agarre adelante al acelerar (hasta 12 % en +50). Más estable, pero gira menos.",
    down: "Hacia Front: quita agarre atrás al acelerar (hasta 12 % en -50). Gira más, pero la cola se puede ir.",
    note: "En 0 no recorta nada. El antipatinaje compensa en parte el recorte. Solo cuenta con el modo arcade desactivado y la ayuda de conducción por debajo de High. En la era 2026 se mueve de 5 en 5." },
  // Avanzado
  { id: "grip", where: "Avanzado", name: "Agarre de neumáticos", ui: "Tyre Grip Level", min: 0, max: 1, def: 0.6, car: true, src: "juego",
    up: "El juego endereza más la trayectoria hacia donde apunta el coche: desliza menos y va por donde lo pones.", down: "Física más pura: el coche derrapa y tú corriges.",
    note: "Es una ayuda de dirección. Con neumáticos fríos ayuda menos. No encontré desventaja en subirlo. En multijugador el juego lo fija en 50." },
  { id: "antispin", where: "Avanzado", name: "Antipatinaje", ui: "Anti-Spin Level", min: 0, max: 1, def: 0.1, car: true, src: "juego",
    up: "Si giras de más, el coche pierde menos agarre; tras un choque los neumáticos resbalan menos tiempo. En 100 no pasa ninguna de las dos.", down: "Al pasarte de giro el coche se va con más facilidad (el doble por debajo de 60 km/h) y tras un choque resbala más tiempo.",
    note: "No es control de tracción: no encontré que reste potencia. Solo afecta a tu coche. En multijugador queda fijo." },
  { id: "downforce", where: "Avanzado", name: "Carga aerodinámica", ui: "Downforce Level", min: 0.5, max: 2, def: 1, car: true, src: "juego",
    up: "Más empuje hacia el suelo: más agarre en curvas rápidas.", down: "Menos agarre a alta velocidad.",
    note: "El empuje crece con la velocidad. En el código no encontré que reste velocidad punta. En multijugador queda fijo." },
  { id: "damage", where: "Avanzado", name: "Daños", ui: "Damage Level", min: 0, max: 3, def: 0.2, car: true, src: "parcial",
    up: "Los choques dañan más el coche (y te pueden mandar a boxes).", down: "En 0 los golpes no dañan.",
    note: "Se aplica a todos los coches de la carrera, también a la IA." },
  { id: "power", where: "Avanzado", name: "Potencia del motor", ui: "Player Engine Power %", min: 0.7, max: 1, def: 1, car: true, src: "juego",
    up: "Más par y más velocidad punta; también aumenta lo que dan el ERS y el DRS.", down: "Coche más lento en todo.",
    note: "Solo tu coche. No encontré desventaja en usar el máximo." },
  { id: "brakeeff", where: "Avanzado", name: "Eficiencia de frenos", ui: "Brake Efficiency %", min: 0.5, max: 1.5, def: 1, car: true, src: "juego",
    up: "Frenas más fuerte: la fuerza de frenada sube en la misma proporción (150 frena un 50 % más fuerte que 100). Por encima de 100 hay además un freno extra que crece con la velocidad.",
    down: "Frenas más flojo: tienes que frenar antes.",
    note: "Solo tu coche. El freno extra no actúa con los neumáticos resbaladizos. En multijugador queda fijo en 100." },
  { id: "recharge", where: "Avanzado", name: "Recarga eléctrica", ui: "Electric Recharge Rate %", min: -1, max: 2, def: 1, off: 1, car: true, src: "parcial",
    up: "La batería del ERS se recarga antes.", down: "Recarga más lenta.", note: "Se aplica a todos los coches." },
  { id: "discharge", where: "Avanzado", name: "Gasto eléctrico", ui: "Electric Discharge Rate %", min: -0.9, max: 2, def: 1, off: 1, car: true, src: "parcial",
    up: "El ERS vacía la batería más rápido.", down: "La batería dura más usando el ERS.", note: "Se aplica a todos los coches." },
  { id: "epower", where: "Avanzado", name: "Potencia eléctrica", ui: "Electric Power Increase %", min: -1, max: 2, def: 1, off: 1, car: true, src: "parcial",
    up: "El ERS da más empuje al acelerar.", down: "El ERS empuja menos.", note: "Se aplica a todos los coches." },
  { id: "espeed", where: "Avanzado", name: "Velocidad eléctrica", ui: "Electric Top Speed Increase %", min: -1, max: 2, def: 1, off: 1, car: true, src: "parcial",
    up: "Más velocidad punta con el ERS activo.", down: "Menos velocidad extra con el ERS.", note: "Se aplica a todos los coches." },
  { id: "slip", where: "Avanzado", name: "Rebufo", ui: "Slipstream Efficiency %", min: -1, max: 2, def: 1, off: 1, car: true, src: "parcial",
    up: "Detrás de otro coche ganas más velocidad: más fácil adelantar.", down: "El rebufo ayuda menos.", note: "Se aplica a todos los coches." },
  { id: "cons", where: "Avanzado", name: "Consumo de neumáticos", ui: "Tyre Consumption %", min: 0.1, max: 1.5, def: 1, car: true, src: "juego",
    up: "Las gomas se gastan más rápido: más paradas.", down: "Al mínimo (10) casi no se gastan y nadie para.", note: "Multiplica el desgaste de todos. Ver la calculadora de estrategia." },
  { id: "consdiff", where: "Avanzado", name: "Diferencia de consumo", ui: "Tyre Consumption Difference %", min: 0.5, max: 1.5, def: 1, car: true, src: "juego",
    up: "El duro y el medio duran mucho más que el blando.", down: "Los tres se gastan parecido.", note: "El blando no cambia." },
  // controles
  { id: "steer", where: "Controles", name: "Sensibilidad de dirección", ui: "Steer Sensitivity", min: 0, max: 2, def: 0.5, car: true, src: "parcial",
    up: "Gira más con el mismo movimiento: más rápido, más nervioso.", down: "Respuesta más suave y precisa.", note: "Cambia tu mando, no la física del coche." },
  { id: "accel", where: "Controles", name: "Sensibilidad del acelerador", ui: "Accelerator Pressure", min: 0.1, max: 1, def: 0.5, car: true, src: "parcial",
    up: "Llegas antes a fondo: más agresivo, más patinaje.", down: "Más control al dosificar.", note: "Cambia tu mando, no la física del coche." },
  { id: "brakep", where: "Controles", name: "Sensibilidad del freno", ui: "Brake Pressure", min: 0.1, max: 1, def: 0.5, car: true, src: "parcial",
    up: "Frenada más fuerte con menos recorrido: riesgo de bloquear.", down: "Frenada más progresiva.", note: "Cambia tu mando, no la física del coche." },
  // jugabilidad (GAMEPLAY)
  { id: "legacy", where: "Jugabilidad", name: "Modo arcade", ui: "Use Legacy Handling (Arcade)", min: 0, max: 1, def: 0, opts: ["Desactivado", "Activado"], car: true, src: "parcial",
    up: "Activado: el juego te endereza el coche según la ayuda de conducción (Low 25 %, Medium 50 %, High por completo). Gira con más soltura y perdona derrapes.",
    down: "Desactivado: física nueva, más exigente al frenar y al acelerar. Solo así cuenta el Aero Balance.",
    note: "En multijugador el juego lo ignora. Mira si tu torneo lo permite." },
  { id: "help", where: "Jugabilidad", name: "Ayuda de conducción", ui: "Driving Help Level", min: 0, max: 3, def: 0, opts: ["Off", "Low", "Medium", "High"], car: true, src: "parcial",
    up: "Más ayuda. Con el modo arcade, más corrección de la dirección; en High el Aero Balance deja de contar.", down: "Menos ayuda: más control propio y más riesgo.",
    note: "Los nombres Off y High son supuestos; tu captura mostraba Low." },
  { id: "aerolock", where: "Jugabilidad", name: "Bloquear alerón en carrera", ui: "Disable AERO/WING Setup During Driving", min: 0, max: 1, def: 0, opts: ["Desactivado", "Activado"], car: true, src: "parcial",
    up: "Activado: no se puede cambiar alerón ni balance mientras conduces.", down: "Desactivado: se pueden ajustar en carrera.",
    note: "Efecto deducido por el nombre, no comprobado." },
  // no tocan tu coche
  { id: "aggr", where: "Avanzado", name: "Agresividad de la IA", ui: "AI Aggressiveness %", min: 0.5, max: 1.5, def: 1, car: false, src: "juego",
    up: "Los rivales atacan más y marcan mejores tiempos en clasificación.", down: "IA más tranquila.", note: "No afecta a tu coche." },
  { id: "aipower", where: "Avanzado", name: "Potencia de la IA", ui: "AI Engine Power %", min: 0.7, max: 1, def: 1, car: false, src: "juego",
    up: "Rivales más rápidos.", down: "Rivales más lentos.", note: "No afecta a tu coche." },
];

export const byId = Object.fromEntries(SETTINGS.map((s) => [s.id, s]));

/* ---- ajustes de cada piloto ---- */
export const GROUPS = [
  ["Configuración del coche", ["wing", "brake", "aero"]],
  ["Avanzado", ["grip", "antispin", "downforce", "damage", "power", "brakeeff", "recharge", "discharge", "epower", "espeed", "slip", "cons", "consdiff"]],
  ["Controles", ["steer", "accel", "brakep"]],
  ["Jugabilidad", ["legacy", "help", "aerolock"]],
];
export const MINE_IDS = GROUPS.flatMap(([, ids]) => ids);

/* Orden de la tabla de recomendaciones: cada ajuste recomendado debe aparecer aquí. */
export const CALC_ORDER = [
  ["Configuración del coche", ["wing", "brake", "aero"]],
  ["Avanzado", ["downforce", "power", "brakeeff", "antispin", "grip"]],
  ["Controles", ["steer", "accel", "brakep"]],
  ["Jugabilidad", ["legacy", "help"]],
];

export function defaults() {
  const out = {};
  for (const s of SETTINGS) out[s.id] = s.def;
  return out;
}

/* Carga aerodinámica que pide cada trazado (0 rápido, 1 lento). Sugerencia según el circuito real. */
export const DEMAND = {
  "Italia": 0.1, "Las Vegas": 0.2, "Azerbaiyán": 0.2, "Arabia Saudita": 0.25, "Bélgica": 0.25, "Canadá": 0.35, "Hockenheim": 0.35,
  "Austria": 0.4, "Miami": 0.4, "Sochi": 0.4, "Baréin": 0.45, "Abu Dabi": 0.45, "Australia": 0.45, "Brasil": 0.45,
  "China": 0.5, "Austin": 0.5, "Estados Unidos": 0.5, "Malasia": 0.5, "Estambul": 0.5,
  "Gran Bretaña": 0.55, "Imola": 0.55, "Portimão": 0.55, "Mugello": 0.55, "España": 0.55, "Magny-Cours": 0.55,
  "Catar": 0.6, "Japón": 0.6, "México": 0.6, "Barcelona": 0.65, "Países Bajos": 0.65, "Jerez": 0.65, "Kyalami": 0.65,
  "Madrid": 0.7, "Hungría": 0.8, "Singapur": 0.85, "Mónaco": 0.9,
};

export function KIND(d) {
  return d <= 0.3 ? "rápido, de rectas largas" : d >= 0.7 ? "lento y trabado" : "mixto";
}

export const STYLES = {
  conservador: { aero: 0.55, legacy: 1, help: 2, wing: 0.1, brake: 0.42, antispin: 1, grip: 1, steer: 0.8, accel: 0.4, brakep: 0.5, brakeeff: 1.2,
    text: "Prioriza terminar sin errores: más apoyo, frenada estable y mando suave." },
  equilibrado: { aero: 0.5, legacy: 0, help: 1, wing: 0, brake: 0.46, antispin: 0.8, grip: 0.85, steer: 1.1, accel: 0.55, brakep: 0.6, brakeeff: 1.3,
    text: "Punto de partida para la mayoría de pilotos." },
  agresivo: { aero: 0.45, legacy: 0, help: 0, wing: -0.1, brake: 0.5, antispin: 0.6, grip: 0.7, steer: 1.5, accel: 0.7, brakep: 0.75, brakeeff: 1.4,
    text: "Busca velocidad punta y frenadas al límite para adelantar. Pide más precisión." },
  goat: { aero: 0.4, legacy: 1, help: 2, wing: -0.2, brake: 0.55, antispin: 1, grip: 1, steer: 1.7, accel: 0.9, brakep: 0.85, brakeeff: 1.5,
    text: "Para sacar todo lo posible del coche: usa las ayudas que te deje el torneo (modo arcade, ayuda Medium, agarre y antipatinaje al máximo) y lleva al límite lo que no esté fijo: mínimo alerón, freno algo atrás para rotar y mando muy rápido." },
};

/* mine: valores internos actuales (objeto id -> valor). fixed: ids fijados por el torneo (Set o array).
   Devuelve { d, r, extra }: r = valores recomendados, extra = notas de compensación por id. */
export function recommend(trackName, style, wet, mine = defaults(), fixed = [], max = {}) {
  const fixedSet = new Set(fixed);
  const m = (k) => (mine[k] ?? byId[k].def);
  const d = own(DEMAND, trackName) ? DEMAND[trackName] : 0.5;
  if (!own(STYLES, style)) throw new RangeError(`Estilo desconocido: ${style}`);
  const st = STYLES[style];
  const r = {
    wing: 0.15 + d * 0.7 + st.wing + (wet ? 0.15 : 0),
    brake: st.brake - (wet ? 0.05 : 0),
    aero: st.aero,
    downforce: 2, power: 1,
    antispin: st.antispin + (wet ? 0.3 : 0) + (d >= 0.7 ? 0.05 : 0),
    grip: st.grip + (wet ? 0.1 : 0),
    steer: st.steer + (d >= 0.7 ? 0.1 : d <= 0.3 ? -0.1 : 0),
    accel: st.accel - (wet ? 0.1 : 0),
    brakep: st.brakep - (wet ? 0.1 : 0),
    brakeeff: st.brakeeff - (wet ? 0.1 : 0),
    legacy: st.legacy, help: st.help + (wet && st.help < 3 ? 1 : 0),
  };
  /* Compensar lo que fija el torneo con los ajustes que quedan libres. */
  const extra = {};
  const free = (k) => !fixedSet.has(k);
  const note = (k, text) => { extra[k] = (extra[k] ? extra[k] + " " : "") + text; };
  const gap = (k) => (fixedSet.has(k) ? r[k] - m(k) : 0); // > 0: el torneo lo deja por debajo de lo ideal
  const g = gap("grip");
  if (g > 0.05) {
    if (free("antispin")) { r.antispin += g * 0.6; note("antispin", "Sube porque el torneo deja el agarre bajo."); }
    if (free("steer")) { r.steer -= g * 0.5; note("steer", "Algo menos de giro: con poco agarre el coche se cruza antes."); }
    if (free("brake")) { r.brake -= 0.05; note("brake", "Un paso más hacia Front porque el torneo deja poco agarre."); }
  } else if (g < -0.05 && free("steer")) { r.steer += Math.min(0.2, -g * 0.4); note("steer", "Con más agarre del torneo puedes girar más."); }
  const a = gap("antispin");
  if (a > 0.05) {
    if (free("accel")) { r.accel -= a * 0.5; note("accel", "Más suave: el torneo deja poco antipatinaje."); }
    if (free("grip")) { r.grip += a * 0.3; note("grip", "Algo más de agarre para compensar el poco antipatinaje."); }
  }
  const df = gap("downforce");
  if (df > 0.05 && free("wing")) { r.wing += (df / 1.5) * 0.25; note("wing", "Más alerón: el torneo limita la carga aerodinámica."); }
  const w = gap("wing");
  if (w > 0.08) {
    if (free("grip")) { r.grip += 0.05; note("grip", "Un poco más: el torneo deja poco alerón."); }
    if (free("brake")) { r.brake -= 0.05; note("brake", "Un paso más hacia Front porque el torneo deja poco alerón."); }
  }
  const be = gap("brakeeff");
  if (be > 0.05 && free("brakep")) { r.brakep += be * 0.3; note("brakep", "Algo más: el torneo limita la eficiencia de frenos."); }
  for (const k of Object.keys(r)) {
    const s = byId[k], step = s.step || 1;
    r[k] = fixedSet.has(k) ? m(k) : fromG(s, Math.round(G(s, clampSetting(r[k], s)) / step) * step); // múltiplo del paso del juego
  }
  /* Máximos del torneo (unidades internas): se recortan lo que no esté fijo. */
  for (const [k, cap] of Object.entries(max)) {
    if (!own(r, k) || fixedSet.has(k) || !(r[k] > cap)) continue;
    r[k] = cap;
    note(k, `Tu torneo permite como máximo ${show(byId[k], cap)}.`);
  }
  return { d, r, extra };
}

const WHY = {
  wing: (d, wet) => (d <= 0.3 ? "Pista de rectas largas: poco alerón para ganar punta." : d >= 0.7 ? "Muchas curvas lentas: el apoyo vale más que la punta." : "Trazado mixto: alerón intermedio.") + (wet ? " Con lluvia, algo más de apoyo." : ""),
  brake: (d, wet, r) => {
    const g = G(byId.brake, r.brake);
    const side = g < 0 ? "Hacia Front (más freno adelante): frenada más estable." : g > 0 ? "Hacia Rear (más freno atrás): el coche gira más al frenar, pero pide más control." : "Repartido por igual entre adelante y atrás.";
    return side + (wet ? " Con lluvia, un paso más hacia Front." : "");
  },
  aero: (d, wet, r) => {
    const g = G(byId.aero, r.aero);
    return g < 0 ? `Hacia Front: un ${(-g * 0.25).toLocaleString("es", { maximumFractionDigits: 1 })} % menos de agarre atrás al acelerar; el coche rota más.`
      : g > 0 ? `Hacia Rear: un ${(g * 0.25).toLocaleString("es", { maximumFractionDigits: 1 })} % menos de agarre adelante al acelerar; más estable.`
      : "Neutro: no recorta el agarre de ningún eje.";
  },
  legacy: (d, wet, r) => (r.legacy ? "El juego te corrige los derrapes y puedes ir más al límite. Si tu torneo no lo permite, márcalo como fijo." : "Física nueva: no te corrige y te deja usar el Aero Balance."),
  help: (d, wet, r) => (wet ? "Con lluvia, un punto más de ayuda." : "Según tu estilo.") + (r.legacy ? "" : " Sin modo arcade la ayuda no corrige la dirección."),
  downforce: () => "Máximo: no encontré desventaja en el código. Si el torneo lo fija, usa el valor del torneo.",
  power: () => "Máximo: es tu potencia y no tiene contra.",
  brakeeff: (d, wet) => "Frenadas más cortas: la fuerza sube en la misma proporción que el número." + (wet ? " Con lluvia, un poco menos para no pasarte." : ""),
  antispin: (d, wet) => "Más antipatinaje no resta potencia: solo evita que el coche se vaya al pasarte de giro y que resbale tras un choque." + (wet ? " Con lluvia, al máximo." : ""),
  grip: (d, wet) => "Más agarre endereza el coche hacia donde apuntas y no resta velocidad." + (wet ? " Con lluvia, más todavía." : " Bájalo solo si prefieres el coche más suelto."),
  steer: (d) => (d >= 0.7 ? "Curvas cerradas: algo más de giro." : d <= 0.3 ? "Curvas rápidas: un poco menos para no corregir de más." : "Según tu estilo."),
  accel: (d, wet) => (wet ? "Con lluvia, más suave para no patinar." : "Según tu estilo."),
  brakep: (d, wet) => (wet ? "Con lluvia, más progresivo para no bloquear." : "Según tu estilo."),
};

/* Motivo de un ajuste recomendado. "" si el ajuste no tiene texto. */
export function why(id, d, wet, r = {}) {
  return own(WHY, id) ? WHY[id](d, wet, r) : "";
}

/* Enlace/compartir: todos los ajustes del piloto en unidades de juego (G), más fijos y extras (c, e, l...). */
export function encodeShare(mine, fixed = [], extra = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
  for (const id of MINE_IDS) {
    const s = byId[id];
    p.set(id, String(G(s, mine[id] ?? s.def)));
  }
  const list = [...fixed].filter((k) => own(byId, k));
  if (list.length) p.set("fijos", list.join(","));
  return p.toString();
}

/* Lee un enlace (string o URLSearchParams). Valores fuera de rango se recortan; lo que falte toma su valor por defecto. */
export function decodeShare(params = "") {
  const hash = new URLSearchParams(typeof params === "string" ? params.replace(/^[#?]/, "") : params);
  const mine = {};
  for (const s of SETTINGS) {
    const raw = hash.get(s.id);
    mine[s.id] = raw !== null && raw !== "" && Number.isFinite(Number(raw)) ? fromG(s, raw) : s.def;
  }
  const fixed = new Set();
  if (hash.has("fijos")) for (const k of hash.get("fijos").split(",")) if (own(byId, k)) fixed.add(k);
  const c = hash.get("c") || null;
  const e = own(STYLES, hash.get("e") ?? "") ? hash.get("e") : null;
  const l = ["dry", "wet"].includes(hash.get("l")) ? hash.get("l") : null;
  return { mine, fixed, c, e, l };
}

/* Ajustes fijos por el torneo para una temporada: { id: valor en unidades de juego (G) }.
   {} significa que no se fija nada. Devuelve { ok: true, value } o { ok: false, error } en español. */
export function validateFixedSetup(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Los ajustes fijos deben ser un objeto (ajuste -> valor)' };
  }
  const value = {};
  for (const [id, raw] of Object.entries(input)) {
    if (!own(byId, id)) return { ok: false, error: `Ajuste desconocido: ${id}` };
    const s = byId[id];
    const lo = G(s, s.min);
    const hi = G(s, s.max);
    const label = `${s.name} (${id})`;
    if (!Number.isInteger(raw)) {
      return { ok: false, error: `${label} debe ser un número entero en unidades de juego, entre ${lo} y ${hi}` };
    }
    if (raw < lo || raw > hi) {
      return { ok: false, error: `${label} debe estar entre ${lo} y ${hi}` };
    }
    if (s.step && raw % s.step !== 0) {
      return { ok: false, error: `${label} debe ser múltiplo de ${s.step}, entre ${lo} y ${hi}` };
    }
    if (s.opts && (raw < 0 || raw >= s.opts.length)) {
      return { ok: false, error: `${label} debe estar entre 0 y ${s.opts.length - 1}` };
    }
    value[id] = raw;
  }
  return { ok: true, value };
}

/* Máximos que puede usar el piloto: { id: valor en unidades de juego (G) }, misma validación que los fijos.
   Un ajuste no puede estar fijo y tener máximo a la vez. fixed: objeto (id -> valor), Set o array de ids. */
export function validateMaxSetup(input, fixed = {}) {
  const checked = validateFixedSetup(input);
  if (!checked.ok) return checked;
  const fixedIds = new Set(fixed instanceof Set || Array.isArray(fixed) ? fixed : Object.keys(fixed));
  for (const id of Object.keys(checked.value)) {
    if (fixedIds.has(id)) {
      return { ok: false, error: `${byId[id].name} (${id}) no puede ser fijo y tener máximo a la vez` };
    }
  }
  return checked;
}
