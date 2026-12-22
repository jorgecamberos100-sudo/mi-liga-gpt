import assert from 'node:assert/strict';
import {
  isCrossCategory,
  matchPoints,
  computeStandings,
  computeScorers,
  roundRobin,
  validateResult,
} from '../../app/league/categories.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

const teams = [
  { id: 'leones', name: 'Leones', category: 'A' },
  { id: 'tigres', name: 'Tigres', category: 'A' },
  { id: 'aguilas', name: 'Águilas', category: 'B' },
  { id: 'lobos', name: 'Lobos', category: 'B' },
];
const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]));
const tournament = {
  ptsWin: 3,
  ptsDraw: 1,
  ptsLoss: 0,
  tiebreakers: ['dg', 'gf', 'wins', 'gc_low', 'fairplay', 'alpha'],
  crossPoints: 'both',
};

const match = (overrides) => ({
  id: 'm1',
  round: 'J1',
  homeId: 'leones',
  awayId: 'tigres',
  status: 'played',
  homeGoals: 0,
  awayGoals: 0,
  events: [],
  pointsOverride: null,
  ...overrides,
});

// Leones (A) le gana 2-1 a Águilas (B): partido cruzado.
// Tigres (A) le gana 1-0 a Leones (A). Lobos (B) le gana 3-0 a Águilas (B).
const crossMatch = match({
  id: 'cross',
  homeId: 'leones',
  awayId: 'aguilas',
  homeGoals: 2,
  awayGoals: 1,
});
const matches = [
  crossMatch,
  match({ id: 'a1', homeId: 'tigres', awayId: 'leones', homeGoals: 1, awayGoals: 0 }),
  match({ id: 'b1', homeId: 'lobos', awayId: 'aguilas', homeGoals: 3, awayGoals: 0 }),
  match({ id: 'pendiente', homeId: 'leones', awayId: 'lobos', status: 'scheduled', homeGoals: null, awayGoals: null }),
];

test('isCrossCategory distingue categorías y tolera category null', () => {
  assert.equal(isCrossCategory(crossMatch, teamsById), true);
  assert.equal(isCrossCategory(matches[1], teamsById), false);
  const sinCategoria = { leones: teams[0], libre: { id: 'libre', name: 'Libre', category: null } };
  assert.equal(isCrossCategory(match({ awayId: 'libre' }), sinCategoria), false);
});

test('partido entre categorías cuenta en tabla general y en la de su categoría', () => {
  const general = computeStandings({ teams, matches, tournament });
  const leonesGeneral = general.find((r) => r.id === 'leones');
  // 2 jugados (el cruzado + el de su categoría); el programado no cuenta.
  assert.deepEqual(
    { pj: leonesGeneral.pj, g: leonesGeneral.g, p: leonesGeneral.p, gf: leonesGeneral.gf, gc: leonesGeneral.gc, pts: leonesGeneral.pts, crossPlayed: leonesGeneral.crossPlayed },
    { pj: 2, g: 1, p: 1, gf: 2, gc: 2, pts: 3, crossPlayed: 1 },
  );
  const aguilasGeneral = general.find((r) => r.id === 'aguilas');
  assert.equal(aguilasGeneral.pj, 2); // cruzado + contra Lobos
  assert.equal(aguilasGeneral.crossPlayed, 1);

  const tablaA = computeStandings({ teams, matches, tournament, categoryId: 'A' });
  const leonesA = tablaA.find((r) => r.id === 'leones');
  // El cruzado cuenta para Leones aunque Águilas sea de la B.
  assert.equal(leonesA.pj, 2);
  assert.equal(leonesA.pts, 3);
  assert.equal(leonesA.gf, 2);
});

test('tabla por categoría excluye equipos y partidos de otras categorías', () => {
  const tablaA = computeStandings({ teams, matches, tournament, categoryId: 'A' });
  assert.deepEqual(tablaA.map((r) => r.id).sort(), ['leones', 'tigres']);
  // Lobos-Águilas (B contra B) no toca la tabla A: Tigres solo jugó 1.
  assert.equal(tablaA.find((r) => r.id === 'tigres').pj, 1);

  const tablaB = computeStandings({ teams, matches, tournament, categoryId: 'B' });
  assert.deepEqual(tablaB.map((r) => r.id).sort(), ['aguilas', 'lobos']);
  assert.equal(tablaB.find((r) => r.id === 'aguilas').pj, 2); // cruzado + B
  assert.equal(tablaB.find((r) => r.id === 'lobos').pj, 1);
});

test("crossPoints 'none': el cruzado no reparte puntos pero sí cuenta el partido", () => {
  const sinPuntos = { ...tournament, crossPoints: 'none' };
  assert.deepEqual(matchPoints(crossMatch, sinPuntos, teamsById), {
    home: 0,
    away: 0,
    source: 'cross-none',
  });
  const tablaA = computeStandings({ teams, matches, tournament: sinPuntos, categoryId: 'A' });
  const leones = tablaA.find((r) => r.id === 'leones');
  assert.equal(leones.pj, 2);
  assert.equal(leones.g, 1); // el triunfo sigue en su récord
  assert.equal(leones.pts, 0); // pero sin puntos del cruzado, y perdió el otro
  // Un partido de la misma categoría no se afecta.
  assert.deepEqual(matchPoints(matches[1], sinPuntos, teamsById), {
    home: 3,
    away: 0,
    source: 'result',
  });
});

test('reparto manual: sin override cuenta normal pendiente; con override y motivo manda el reparto', () => {
  const manual = { ...tournament, crossPoints: 'manual' };
  assert.deepEqual(matchPoints(crossMatch, manual, teamsById), {
    home: 3,
    away: 0,
    source: 'cross-manual-pending',
  });

  const repartido = match({
    ...crossMatch,
    pointsOverride: { home: 2, away: 1, reason: 'Acuerdo de delegados: se reparten los puntos' },
  });
  assert.deepEqual(matchPoints(repartido, manual, teamsById), {
    home: 2,
    away: 1,
    source: 'override',
  });
  assert.equal(validateResult(repartido).ok, true);

  const tablaB = computeStandings({
    teams,
    matches: [repartido],
    tournament: manual,
    categoryId: 'B',
  });
  assert.equal(tablaB.find((r) => r.id === 'aguilas').pts, 1);
});

test('override sin motivo: validateResult lo rechaza y matchPoints lo ignora', () => {
  const sinMotivo = match({
    ...crossMatch,
    pointsOverride: { home: 2, away: 1, reason: '  ' },
  });
  const result = validateResult(sinMotivo);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes('motivo')));
  // Al no ser válido, caen los puntos normales del resultado.
  assert.deepEqual(matchPoints(sinMotivo, tournament, teamsById), {
    home: 3,
    away: 0,
    source: 'result',
  });
});

test('desempate por diferencia de goles (dg) a igualdad de puntos', () => {
  const soloA = teams.filter((t) => t.category === 'A');
  const tabla = computeStandings({
    teams: [...soloA, { id: 'pumas', name: 'Pumas', category: 'A' }],
    matches: [
      match({ id: 'd1', homeId: 'leones', awayId: 'pumas', homeGoals: 1, awayGoals: 0 }),
      match({ id: 'd2', homeId: 'tigres', awayId: 'pumas', homeGoals: 4, awayGoals: 0 }),
    ],
    tournament,
    categoryId: 'A',
  });
  // Leones y Tigres: 3 pts; Tigres dg +4, Leones dg +1.
  assert.deepEqual(tabla.map((r) => r.id), ['tigres', 'leones', 'pumas']);
  assert.deepEqual(tabla.map((r) => r.pos), [1, 2, 3]);
});

test('fairplay: amarilla vale 1 y roja 3', () => {
  const tabla = computeStandings({
    teams,
    matches: [
      match({
        homeGoals: 1,
        awayGoals: 1,
        events: [
          { kind: 'yellow', teamId: 'leones', playerId: 'p1', player: 'Uno', minute: 10 },
          { kind: 'red', teamId: 'leones', playerId: 'p2', player: 'Dos', minute: 80 },
          { kind: 'yellow', teamId: 'tigres', playerId: 'p3', player: 'Tres', minute: 30 },
        ],
      }),
    ],
    tournament,
    categoryId: 'A',
  });
  assert.equal(tabla.find((r) => r.id === 'leones').fair, 4);
  assert.equal(tabla.find((r) => r.id === 'tigres').fair, 1);
});

test('goleo suma por jugador, solo partidos jugados, con playerId o solo nombre', () => {
  const players = [
    { id: 'p9', teamId: 'leones', name: 'Nueve' },
    { id: 'p10', teamId: 'aguilas', name: 'Diez' },
  ];
  const scorers = computeScorers({
    teams,
    players,
    matches: [
      match({
        id: 'g1',
        homeId: 'leones',
        awayId: 'aguilas',
        homeGoals: 2,
        awayGoals: 1,
        events: [
          { kind: 'goal', teamId: 'leones', playerId: 'p9', minute: 5 },
          { kind: 'goal', teamId: 'leones', playerId: 'p9', minute: 60 },
          { kind: 'goal', teamId: 'aguilas', player: 'Diez', minute: 70 },
          { kind: 'yellow', teamId: 'leones', playerId: 'p9', minute: 75 },
        ],
      }),
      match({
        id: 'g2',
        homeId: 'aguilas',
        awayId: 'leones',
        homeGoals: 1,
        awayGoals: 0,
        events: [{ kind: 'goal', teamId: 'aguilas', playerId: 'p10', minute: 20 }],
      }),
      match({
        id: 'g3',
        status: 'scheduled',
        homeGoals: null,
        awayGoals: null,
        events: [{ kind: 'goal', teamId: 'leones', playerId: 'p9', minute: 1 }],
      }),
    ],
  });
  const nueve = scorers.find((s) => s.playerId === 'p9');
  assert.equal(nueve.player, 'Nueve');
  assert.equal(nueve.team, 'Leones');
  assert.equal(nueve.goals, 2);
  // 'Diez' capturado solo por nombre se suma al mismo jugador p10.
  assert.equal(scorers.length, 2);
  assert.equal(scorers.find((s) => s.playerId === 'p10').goals, 2);
  assert.equal(scorers.reduce((sum, s) => sum + s.goals, 0), 4);
  assert.ok(scorers.every((s, i) => i === 0 || scorers[i - 1].goals >= s.goals));
});

test('roundRobin 8 equipos: 7 jornadas, 28 partidos, sin repetir pareja', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const fixtures = roundRobin(ids);
  assert.equal(fixtures.length, 28);
  assert.deepEqual(
    [...new Set(fixtures.map((f) => f.round))],
    ['J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7'],
  );
  const parejas = new Set(fixtures.map((f) => [f.homeId, f.awayId].sort().join('-')));
  assert.equal(parejas.size, 28);
  for (const id of ids) {
    assert.equal(fixtures.filter((f) => f.homeId === id || f.awayId === id).length, 7);
  }
  // Nadie juega dos veces en la misma jornada.
  for (const round of new Set(fixtures.map((f) => f.round))) {
    const enJornada = fixtures.filter((f) => f.round === round);
    const participantes = enJornada.flatMap((f) => [f.homeId, f.awayId]);
    assert.equal(new Set(participantes).size, participantes.length);
  }
});

test('roundRobin impar descansa uno por jornada y vueltas invierte localía', () => {
  const fixtures = roundRobin(['a', 'b', 'c', 'd', 'e']);
  assert.equal(fixtures.length, 10); // C(5,2)
  assert.equal(new Set(fixtures.map((f) => f.round)).size, 5);

  const idaVuelta = roundRobin(['a', 'b', 'c', 'd'], 2);
  assert.equal(idaVuelta.length, 12);
  assert.equal(new Set(idaVuelta.map((f) => f.round)).size, 6);
  const primera = idaVuelta[0];
  const revancha = idaVuelta.find(
    (f) => f.homeId === primera.awayId && f.awayId === primera.homeId,
  );
  assert.ok(revancha);
});

test('validateResult detecta goles de eventos que no cuadran con el marcador', () => {
  const noCuadra = match({
    homeGoals: 2,
    awayGoals: 0,
    events: [{ kind: 'goal', teamId: 'leones', playerId: 'p9', player: 'Nueve', minute: 5 }],
  });
  const result = validateResult(noCuadra);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes('no cuadran')));

  const cuadra = match({
    homeGoals: 1,
    awayGoals: 1,
    events: [
      { kind: 'goal', teamId: 'leones', playerId: 'p9', player: 'Nueve', minute: 5 },
      { kind: 'goal', teamId: 'tigres', playerId: 'p7', player: 'Siete', minute: 50 },
    ],
  });
  assert.deepEqual(validateResult(cuadra), { ok: true, errors: [] });

  // Sin eventos de gol no se exige suma; marcador inválido sí se rechaza.
  assert.equal(validateResult(match({ homeGoals: 3, awayGoals: 2 })).ok, true);
  assert.equal(validateResult(match({ homeGoals: -1 })).ok, false);
  assert.equal(validateResult(match({ homeGoals: 1.5 })).ok, false);
  assert.equal(validateResult(match({ awayGoals: 100 })).ok, false);
});

console.log(`\n${passed} pruebas pasaron`);
