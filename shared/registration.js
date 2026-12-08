// Reglas de número, color y dorsal para pilotos. Las usan el backend y el formulario de inscripción.

export const MIN_NUMBER = 2;
export const MAX_NUMBER = 99;
export const CHAMPION_NUMBER = 1;
export const MAX_TITULARES = 2;
export const MAX_RESERVAS = 1;

// Puesto que ocuparía un piloto nuevo en la escudería; null si ya está completa.
export function teamSlot(titulares = 0, reservas = 0) {
  if (titulares < MAX_TITULARES) return 'Titular';
  if (reservas < MAX_RESERVAS) return 'Reserva';
  return null;
}

// Devuelve { ok: true } o { ok: false, message }. El número 1 es del campeón de la temporada.
export function checkNumber(number, { taken = [], championName = null, seasonName = 'temporada', allowOne = false } = {}) {
  const value = Number(number);
  if (!Number.isInteger(value) || value < 1 || value > MAX_NUMBER) {
    return { ok: false, message: `Elige un número del ${MIN_NUMBER} al ${MAX_NUMBER}.` };
  }

  if (value === CHAMPION_NUMBER) {
    if (allowOne) return { ok: true };
    if (championName) {
      return { ok: false, message: `El 1 está reservado para ${championName}, el campeón.` };
    }
    return { ok: false, message: `El 1 está reservado para el campeón. Se asigna al cerrar la ${seasonName}.` };
  }

  if (value < MIN_NUMBER) {
    return { ok: false, message: `Elige un número del ${MIN_NUMBER} al ${MAX_NUMBER}.` };
  }

  const owner = taken.find((entry) => Number(entry.number) === value);
  if (owner) {
    return { ok: false, message: `El número ${value} ya lo usa ${owner.name}. Elige otro.` };
  }

  return { ok: true };
}

// Texto oscuro sobre colores claros y blanco sobre oscuros, para que el número se lea siempre.
export function plateTextColor(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return '#FFFFFF';
  const value = match[1];
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.179 ? '#121212' : '#FFFFFF';
}

export const STEPS = ['name', 'team', 'number', 'color'];
export const MAX_NAME_LENGTH = 40;

// Valida un paso del formulario. Devuelve el mensaje de error o null si se puede avanzar.
export function validateStep(step, form, info) {
  if (step === 'name') {
    const name = String(form.name || '').trim();
    if (!name) return 'Escribe tu nombre.';
    if (name.length > MAX_NAME_LENGTH) return `El nombre no puede pasar de ${MAX_NAME_LENGTH} caracteres.`;
    const repeated = (info.taken || []).some((entry) => entry.name.trim().toLowerCase() === name.toLowerCase());
    if (repeated) return 'Ya hay un piloto con ese nombre en esta temporada.';
    return null;
  }
  if (step === 'team') {
    if (!form.teamId) return 'Elige una escudería.';
    const team = (info.teams || []).find((item) => item.id === form.teamId);
    if (team && !teamSlot(team.titulares, team.reservas)) return 'Esa escudería ya está completa. Elige otra.';
    return null;
  }
  if (step === 'number') {
    const check = checkNumber(Number(form.number), {
      taken: info.taken || [],
      championName: info.championName ?? null,
      seasonName: info.seasonName || 'temporada',
      allowOne: false,
    });
    return check.ok ? null : check.message;
  }
  if (step === 'color') {
    return normalizePlateColor(form.color) ? null : 'Elige un color para tu placa.';
  }
  return null;
}

// Color válido de dorsal (#RRGGBB) o null.
export function normalizePlateColor(value) {
  if (typeof value !== 'string') return null;
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return match ? `#${match[1].toUpperCase()}` : null;
}
