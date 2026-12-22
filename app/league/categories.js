// Motor puro de categorías versátiles para Mi Liga.
// Sin dependencias. Contrato de datos:
//   team:       { id, name, category }                       (category puede ser null)
//   match:      { id, round, homeId, awayId,
//                 status: 'played' | 'scheduled',
//                 homeGoals, awayGoals,
//                 events: [{ kind: 'goal'|'yellow'|'red', teamId, playerId, player, minute }],
//                 pointsOverride: null | { home, away, reason } }
//   tournament: { ptsWin = 3, ptsDraw = 1, ptsLoss = 0,
//                 tiebreakers = ['dg','gf','wins','gc_low','fairplay','alpha'],
//                 crossPoints: 'both' | 'none' | 'manual' }
//   player:     { id, teamId, name }

const DEFAULT_TIEBREAKERS = ['dg', 'gf', 'wins', 'gc_low', 'fairplay', 'alpha'];

function teamOf(teamsById, id) {
  if (!teamsById) return undefined;
  if (teamsById instanceof Map) return teamsById.get(id);
  return teamsById[id];
}

function byId(items) {
  const map = {};
  for (const item of items ?? []) {
    if (item && item.id != null) map[item.id] = item;
  }
  return map;
}

function isValidPointsValue(value) {
  return Number.isInteger(value) && value >= 0 && value <= 99;
}

// Un override solo es válido con puntos enteros 0-99 y motivo no vacío.
function validOverride(match) {
  const o = match?.pointsOverride;
  if (!o || typeof o !== 'object') return null;
  if (!isValidPointsValue(o.home) || !isValidPointsValue(o.away)) return null;
  if (typeof o.reason !== 'string' || o.reason.trim() === '') return null;
  return o;
}

// Partido entre categorías distintas. Si a un equipo le falta categoría
// (null) o no está en teamsById, no se considera cruzado.
export function isCrossCategory(match, teamsById) {
  const home = teamOf(teamsById, match?.homeId);
  const away = teamOf(teamsById, match?.awayId);
  if (!home || !away) return false;
  if (home.category == null || away.category == null) return false;
  return home.category !== away.category;
}

function resultPoints(match, tournament) {
  const ptsWin = tournament?.ptsWin ?? 3;
  const ptsDraw = tournament?.ptsDraw ?? 1;
  const ptsLoss = tournament?.ptsLoss ?? 0;
  if (match.homeGoals > match.awayGoals) return { home: ptsWin, away: ptsLoss };
  if (match.homeGoals < match.awayGoals) return { home: ptsLoss, away: ptsWin };
  return { home: ptsDraw, away: ptsDraw };
}

// Puntos de un partido: { home, away, source }.
// - Override válido: manda, sea cruzado o no.
// - Cruzado con crossPoints 'none': 0/0, no reparte puntos.
// - Cruzado con crossPoints 'manual' y sin override: cuenta con los puntos
//   normales del resultado hasta que el organizador reparta con un override;
//   source 'cross-manual-pending' marca que ese reparto sigue pendiente.
// - En cualquier otro caso (incluido crossPoints 'both'): puntos por resultado.
// Un partido no jugado no reparte puntos.
export function matchPoints(match, tournament, teamsById) {
  if (!match || match.status !== 'played') {
    return { home: 0, away: 0, source: 'result' };
  }
  const override = validOverride(match);
  if (override) {
    return { home: override.home, away: override.away, source: 'override' };
  }
  if (isCrossCategory(match, teamsById)) {
    if (tournament?.crossPoints === 'none') {
      return { home: 0, away: 0, source: 'cross-none' };
    }
    if (tournament?.crossPoints === 'manual') {
      return { ...resultPoints(match, tournament), source: 'cross-manual-pending' };
    }
  }
  return { ...resultPoints(match, tournament), source: 'result' };
}

const TIEBREAKER_COMPARATORS = {
  dg: (a, b) => b.dg - a.dg,
  gf: (a, b) => b.gf - a.gf,
  wins: (a, b) => b.g - a.g,
  gc_low: (a, b) => a.gc - b.gc,
  // Fairplay: amarilla = 1, roja = 3; menos es mejor.
  fairplay: (a, b) => a.fair - b.fair,
  alpha: (a, b) => String(a.name).localeCompare(String(b.name), 'es'),
};

// Tabla de posiciones. Sin categoryId: general, todos los equipos.
// Con categoryId: solo equipos de esa categoría; un partido cruzado cuenta
// para el equipo de la categoría (pj/goles/puntos según matchPoints) aunque
// el rival sea de otra, y un partido entre dos de otra categoría no cuenta.
// Solo cuentan partidos 'played'. Orden: pts desc y luego los desempates
// del torneo en su orden (por defecto dg, gf, wins, gc_low, fairplay, alpha).
export function computeStandings({ teams = [], matches = [], tournament = {}, categoryId = null } = {}) {
  const teamsById = byId(teams);
  const rowsById = new Map();

  for (const team of teams) {
    if (categoryId != null && team.category !== categoryId) continue;
    rowsById.set(team.id, {
      pos: 0,
      id: team.id,
      name: team.name,
      category: team.category ?? null,
      pj: 0,
      g: 0,
      e: 0,
      p: 0,
      gf: 0,
      gc: 0,
      dg: 0,
      pts: 0,
      fair: 0,
      crossPlayed: 0,
    });
  }

  for (const match of matches) {
    if (!match || match.status !== 'played') continue;
    const homeRow = rowsById.get(match.homeId);
    const awayRow = rowsById.get(match.awayId);
    if (!homeRow && !awayRow) continue;

    const points = matchPoints(match, tournament, teamsById);
    const cross = isCrossCategory(match, teamsById);

    const apply = (row, goalsFor, goalsAgainst, pts) => {
      row.pj += 1;
      row.gf += goalsFor;
      row.gc += goalsAgainst;
      row.pts += pts;
      if (goalsFor > goalsAgainst) row.g += 1;
      else if (goalsFor < goalsAgainst) row.p += 1;
      else row.e += 1;
      if (cross) row.crossPlayed += 1;
    };

    if (homeRow) apply(homeRow, match.homeGoals, match.awayGoals, points.home);
    if (awayRow) apply(awayRow, match.awayGoals, match.homeGoals, points.away);

    for (const event of match.events ?? []) {
      const row = rowsById.get(event?.teamId);
      if (!row) continue;
      if (event.kind === 'yellow') row.fair += 1;
      else if (event.kind === 'red') row.fair += 3;
    }
  }

  const rows = [...rowsById.values()];
  for (const row of rows) row.dg = row.gf - row.gc;

  const tiebreakers = tournament?.tiebreakers ?? DEFAULT_TIEBREAKERS;
  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    for (const key of tiebreakers) {
      const compare = TIEBREAKER_COMPARATORS[key];
      if (!compare) continue;
      const diff = compare(a, b);
      if (diff !== 0) return diff;
    }
    // Cierre determinista si el torneo no incluye 'alpha'.
    return TIEBREAKER_COMPARATORS.alpha(a, b);
  });
  rows.forEach((row, index) => {
    row.pos = index + 1;
  });
  return rows;
}

// Goleo: suma goles de eventos 'goal' en partidos jugados. El evento puede
// traer playerId (se resuelve nombre/equipo con players) o solo player.
// Orden: goles desc; a igualdad, alfabético por jugador.
export function computeScorers({ teams = [], players = [], matches = [] } = {}) {
  const teamsById = byId(teams);
  const playersById = byId(players);
  const scorersByKey = new Map();

  for (const match of matches) {
    if (!match || match.status !== 'played') continue;
    for (const event of match.events ?? []) {
      if (!event || event.kind !== 'goal') continue;
      if (event.playerId == null && !event.player) continue;

      let known = event.playerId != null ? playersById[event.playerId] : undefined;
      if (!known && event.player) {
        // Gol capturado solo con nombre: si coincide con un único jugador
        // registrado (del mismo equipo, si el evento lo trae), es él.
        const candidates = players.filter(
          (p) => p.name === event.player && (event.teamId == null || p.teamId === event.teamId),
        );
        if (candidates.length === 1) known = candidates[0];
      }
      const playerId = event.playerId ?? known?.id ?? null;
      const player = event.player ?? known?.name ?? String(playerId);
      const teamId = event.teamId ?? known?.teamId ?? null;
      const key = playerId != null ? `id:${playerId}` : `name:${teamId ?? ''}:${player}`;

      let row = scorersByKey.get(key);
      if (!row) {
        row = {
          playerId,
          player,
          teamId,
          team: teamOf(teamsById, teamId)?.name ?? null,
          goals: 0,
        };
        scorersByKey.set(key, row);
      }
      row.goals += 1;
    }
  }

  return [...scorersByKey.values()].sort(
    (a, b) => b.goals - a.goals || String(a.player).localeCompare(String(b.player), 'es'),
  );
}

// Todos contra todos por el método del círculo. Con número impar, un equipo
// descansa por jornada. vueltas > 1 repite el calendario invirtiendo
// local/visita en las vueltas pares y sigue numerando jornadas (J1, J2, ...).
export function roundRobin(ids, vueltas = 1) {
  const list = [...(ids ?? [])];
  if (list.length < 2 || !Number.isInteger(vueltas) || vueltas < 1) return [];

  const circle = list.length % 2 === 0 ? list : [...list, null]; // null = descanso
  const size = circle.length;
  const roundsPerVuelta = size - 1;
  const fixtures = [];

  for (let vuelta = 0; vuelta < vueltas; vuelta += 1) {
    const ring = [...circle];
    for (let round = 0; round < roundsPerVuelta; round += 1) {
      const roundName = `J${vuelta * roundsPerVuelta + round + 1}`;
      for (let i = 0; i < size / 2; i += 1) {
        const a = ring[i];
        const b = ring[size - 1 - i];
        if (a == null || b == null) continue; // descanso
        // Alterna localía para no cargar siempre al mismo lado del círculo.
        let [homeId, awayId] = (round + i) % 2 === 0 ? [a, b] : [b, a];
        if (vuelta % 2 === 1) [homeId, awayId] = [awayId, homeId];
        fixtures.push({ round: roundName, homeId, awayId });
      }
      // Gira el círculo dejando fijo el primer elemento.
      ring.splice(1, 0, ring.pop());
    }
  }
  return fixtures;
}

// Valida un resultado capturado: marcador entero 0-99; si hay eventos de gol,
// los goles por equipo deben sumar el marcador; el override exige motivo y
// puntos enteros 0-99.
export function validateResult(match) {
  const errors = [];
  if (!match || typeof match !== 'object') {
    return { ok: false, errors: ['Falta el partido.'] };
  }

  for (const [field, label] of [
    ['homeGoals', 'goles del local'],
    ['awayGoals', 'goles del visitante'],
  ]) {
    if (!isValidPointsValue(match[field])) {
      errors.push(`Los ${label} deben ser un entero entre 0 y 99.`);
    }
  }

  const events = match.events ?? [];
  if (!Array.isArray(events)) {
    errors.push('Los eventos deben ser una lista.');
  } else {
    const goalEvents = events.filter((event) => event?.kind === 'goal');
    if (goalEvents.length > 0) {
      let homeEventGoals = 0;
      let awayEventGoals = 0;
      for (const event of goalEvents) {
        if (event.teamId === match.homeId) homeEventGoals += 1;
        else if (event.teamId === match.awayId) awayEventGoals += 1;
        else errors.push('Hay un gol de un equipo que no juega este partido.');
      }
      if (isValidPointsValue(match.homeGoals) && homeEventGoals !== match.homeGoals) {
        errors.push(
          `Los goles del local no cuadran: marcador ${match.homeGoals}, eventos de gol ${homeEventGoals}.`,
        );
      }
      if (isValidPointsValue(match.awayGoals) && awayEventGoals !== match.awayGoals) {
        errors.push(
          `Los goles del visitante no cuadran: marcador ${match.awayGoals}, eventos de gol ${awayEventGoals}.`,
        );
      }
    }
  }

  const override = match.pointsOverride;
  if (override != null) {
    if (typeof override !== 'object') {
      errors.push('El reparto de puntos debe ser un objeto { home, away, reason }.');
    } else {
      if (!isValidPointsValue(override.home) || !isValidPointsValue(override.away)) {
        errors.push('Los puntos del reparto deben ser enteros entre 0 y 99.');
      }
      if (typeof override.reason !== 'string' || override.reason.trim() === '') {
        errors.push('El reparto de puntos necesita un motivo.');
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
