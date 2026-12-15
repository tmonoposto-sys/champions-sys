import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SETTINGS,
  byId,
  DEMAND,
  STYLES,
  G,
  fromG,
  defaults,
  recommend,
  why,
  encodeShare,
  decodeShare,
  validateFixedSetup,
} from './setup.js';

const TRACKS = Object.keys(DEMAND);
const STYLE_NAMES = Object.keys(STYLES);

test('hay 36 trazados, 4 estilos y todo el grid tiene 3456 valores', () => {
  assert.equal(TRACKS.length, 36);
  assert.equal(STYLE_NAMES.length, 4);
});

test('cada recomendación está en rango y es múltiplo del paso del juego', () => {
  const errors = [];
  let checked = 0;
  for (const track of TRACKS) {
    for (const style of STYLE_NAMES) {
      for (const wet of [false, true]) {
        const { r } = recommend(track, style, wet, defaults(), []);
        for (const k of Object.keys(r)) {
          const s = byId[k];
          const v = r[k];
          checked++;
          if (!(v >= s.min && v <= s.max)) errors.push(`${track}/${style}/${wet} ${k}=${v} fuera de rango`);
          if (s.step && G(s, v) % s.step !== 0) errors.push(`${track}/${style}/${wet} ${k}=${G(s, v)} no es múltiplo de ${s.step}`);
        }
      }
    }
  }
  assert.deepEqual(errors, []);
  assert.equal(checked, 3456);
});

test('el texto del balance de frenos sigue el signo de G(brake)', () => {
  for (const track of TRACKS) {
    for (const style of STYLE_NAMES) {
      for (const wet of [false, true]) {
        const { d, r } = recommend(track, style, wet, defaults(), []);
        const g = G(byId.brake, r.brake);
        const expected = g < 0 ? 'Hacia Front' : g > 0 ? 'Hacia Rear' : 'Repartido';
        assert.ok(why('brake', d, wet, r).startsWith(expected), `${track}/${style}/${wet}: ${why('brake', d, wet, r)}`);
      }
    }
  }
});

test('el texto del balance aerodinámico sigue el signo de G(aero)', () => {
  for (const track of TRACKS) {
    for (const style of STYLE_NAMES) {
      for (const wet of [false, true]) {
        const { d, r } = recommend(track, style, wet, defaults(), []);
        const g = G(byId.aero, r.aero);
        const expected = g < 0 ? 'Hacia Front' : g > 0 ? 'Hacia Rear' : 'Neutro';
        assert.ok(why('aero', d, wet, r).startsWith(expected), `${track}/${style}/${wet}: ${why('aero', d, wet, r)}`);
      }
    }
  }
});

test('los ajustes fijados se devuelven sin cambios', () => {
  const mine = defaults();
  mine.grip = 0.3;
  mine.steer = 1.23;
  mine.downforce = 1.7;
  const { r } = recommend('Mónaco', 'agresivo', true, mine, ['grip', 'steer', 'downforce']);
  assert.equal(r.grip, 0.3);
  assert.equal(r.steer, 1.23);
  assert.equal(r.downforce, 1.7);
});

test('con el agarre fijado en 0.3 el freno baja un paso hacia Front y el antipatinaje sube', () => {
  const base = recommend('Canadá', 'equilibrado', false, defaults(), []);
  const mine = defaults();
  mine.grip = 0.3;
  const fixedGrip = recommend('Canadá', 'equilibrado', false, mine, ['grip']);

  assert.equal(G(byId.brake, fixedGrip.r.brake) - G(byId.brake, base.r.brake), -5);
  assert.ok(G(byId.antispin, fixedGrip.r.antispin) > G(byId.antispin, base.r.antispin));
  assert.equal(fixedGrip.r.grip, 0.3);
  assert.ok(fixedGrip.extra.brake.includes('Un paso más hacia Front'));
  assert.ok(fixedGrip.extra.antispin.includes('Sube porque el torneo deja el agarre bajo.'));
});

test('why devuelve cadena vacía para ajustes sin texto', () => {
  assert.equal(why('damage', 0.5, false, {}), '');
  assert.equal(why('constructor', 0.5, false, {}), '');
});

test('compartir: los 21 valores del ejemplo salen en unidades de juego y vuelven igual', () => {
  const game = {
    wing: -50, brake: -10, aero: -50, grip: 55, antispin: 45, downforce: 200, damage: 252,
    power: 100, brakeeff: 110, recharge: 200, discharge: 100, epower: 60, espeed: 50,
    slip: 102, cons: 10, consdiff: 100, steer: 162, accel: 60, brakep: 68, legacy: 1, help: 1,
  };
  const mine = defaults();
  for (const [id, n] of Object.entries(game)) mine[id] = fromG(byId[id], n);

  const extra = { c: 'Canadá', e: 'equilibrado', l: 'dry' };
  const params = encodeShare(mine, new Set(['grip']), extra);
  const p = new URLSearchParams(params);

  for (const [id, n] of Object.entries(game)) assert.equal(p.get(id), String(n), id);
  assert.equal(p.get('fijos'), 'grip');
  assert.equal(p.get('c'), 'Canadá');

  const back = decodeShare(params);
  for (const id of Object.keys(game)) assert.equal(back.mine[id], mine[id], id);
  assert.deepEqual([...back.fixed], ['grip']);
  assert.equal(back.c, 'Canadá');
  assert.equal(back.e, 'equilibrado');
  assert.equal(back.l, 'dry');
});

test('decodeShare recorta valores fuera de rango y pone los que faltan por defecto', () => {
  const back = decodeShare('#grip=999&steer=-500&e=inventado&l=rain&fijos=grip,nada');
  assert.equal(back.mine.grip, 1);
  assert.equal(back.mine.steer, 0);
  assert.equal(back.mine.antispin, byId.antispin.def);
  assert.equal(back.e, null);
  assert.equal(back.l, null);
  assert.deepEqual([...back.fixed], ['grip']);
});

test('SETTINGS tiene todos los ajustes con id único', () => {
  const ids = SETTINGS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 24);
});

test('validateFixedSetup acepta un ajuste fijo válido y devuelve los valores limpios', () => {
  const sample = { grip: 50, antispin: 10, wing: -50, legacy: 0 };
  const res = validateFixedSetup(sample);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, sample);
});

test('validateFixedSetup acepta un objeto vacío (nada fijado)', () => {
  assert.deepEqual(validateFixedSetup({}), { ok: true, value: {} });
});

test('validateFixedSetup rechaza valores fuera de rango con el nombre y el rango', () => {
  const res = validateFixedSetup({ grip: 150 });
  assert.equal(res.ok, false);
  assert.match(res.error, /Agarre de neumáticos/);
  assert.match(res.error, /entre 0 y 100/);
});

test('validateFixedSetup rechaza un alerón que no es múltiplo de 5', () => {
  const res = validateFixedSetup({ wing: 47 });
  assert.equal(res.ok, false);
  assert.match(res.error, /Alerón/);
  assert.match(res.error, /múltiplo de 5/);
});

test('validateFixedSetup rechaza ids desconocidos', () => {
  const res = validateFixedSetup({ nada: 1 });
  assert.equal(res.ok, false);
  assert.match(res.error, /nada/);
});

test('validateFixedSetup rechaza valores que no son enteros', () => {
  const res = validateFixedSetup({ grip: 50.5 });
  assert.equal(res.ok, false);
  assert.match(res.error, /Agarre de neumáticos/);
  assert.equal(validateFixedSetup({ grip: '50' }).ok, false);
});

test('validateFixedSetup rechaza algo que no es un objeto plano', () => {
  assert.equal(validateFixedSetup(null).ok, false);
  assert.equal(validateFixedSetup([]).ok, false);
  assert.equal(validateFixedSetup('grip').ok, false);
});
