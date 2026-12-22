// Liga de ejemplo de Mi Liga (Fase 1).
// Generador determinista: misma fecha de entrada -> mismo estado.
// Sin dependencias, sin Math.random: todo sale de una semilla fija.
// Los nombres son inventados; no se incluyen fechas de nacimiento ni teléfonos.

export const DEMO_TEAM_IDS = [
  'mezquite',
  'faro',
  'cumbres',
  'halcones',
  'furia',
  'barrio',
  'leones',
  'puerto',
];

const TEAM_SEED = [
  { id: 'mezquite', name: 'Atlético Mezquite', short: 'MEZ', category: 'A', color: '#2f5d3a', color2: '#d9c27a', shield: 'shield-diamond', delegate: 'Rubén Cárdenas' },
  { id: 'faro', name: 'Deportivo Faro', short: 'FAR', category: 'A', color: '#16283f', color2: '#b23a48', shield: 'shield-circle', delegate: 'Martín Solís' },
  { id: 'cumbres', name: 'Real Cumbres', short: 'CUM', category: 'A', color: '#4a3b63', color2: '#cbb8e6', shield: 'shield-triangle', delegate: 'Elena Vargas' },
  { id: 'halcones', name: 'Halcones del Sur', short: 'HAL', category: 'A', color: '#14555a', color2: '#f0d48a', shield: 'shield-chevron', delegate: 'Óscar Paredes' },
  { id: 'furia', name: 'Furia Roja', short: 'FUR', category: 'B', color: '#8c2b2b', color2: '#f3e2c7', shield: 'shield-diagonal', delegate: 'Carmen Ibarra' },
  { id: 'barrio', name: 'Barrio Alto', short: 'BAR', category: 'B', color: '#7a4a21', color2: '#efe0c0', shield: 'shield-stripes', delegate: 'Hugo Mendieta' },
  { id: 'leones', name: 'Leones del Valle', short: 'LEO', category: 'B', color: '#8a6d1f', color2: '#1f1f1f', shield: 'shield-cross', delegate: 'Raúl Quintana' },
  { id: 'puerto', name: 'Puerto Norte', short: 'PUE', category: 'B', color: '#38618c', color2: '#d7e6f2', shield: 'shield-wave', delegate: 'Sofía Aguirre' },
];

const FEE = 1200;

// Abonos por equipo. El saldo se calcula como fee - suma de abonos,
// así que siempre cuadra: halcones debe 600 y puerto debe 1200.
const PAYMENT_PLAN = {
  mezquite: [600, 600],
  faro: [1200],
  cumbres: [1200],
  halcones: [600],
  furia: [1200],
  barrio: [1200],
  leones: [600, 600],
  puerto: [],
};

const FIRST_NAMES = [
  'Adrián', 'Bruno', 'César', 'Damián', 'Esteban', 'Fabián', 'Gael', 'Héctor',
  'Iván', 'Julián', 'Kevin', 'Leonardo', 'Mateo', 'Néstor', 'Omar', 'Pablo',
  'Renato', 'Samuel', 'Tomás', 'Uriel', 'Víctor', 'Walter', 'Xavier', 'Yahir',
  'Zaid', 'Alan', 'Brayan', 'Cristian', 'Diego', 'Emiliano', 'Fernando', 'Gerardo',
  'Hernán',
];

const LAST_NAMES = [
  'Aguilar', 'Benítez', 'Cabrera', 'Delgado', 'Escobar', 'Fuentes', 'Galván',
  'Herrera', 'Iñiguez', 'Jiménez', 'Lara', 'Montes', 'Navarro', 'Orozco',
  'Palacios', 'Quintero', 'Rentería', 'Salazar', 'Téllez', 'Urbano', 'Valdez',
  'Zamora', 'Arriaga', 'Beltrán', 'Cervantes', 'Durán', 'Espinoza', 'Figueroa',
  'Guerrero', 'Huerta', 'Lozano', 'Márquez', 'Núñez', 'Olivares', 'Peña',
  'Ríos', 'Serrano',
];

// Plantilla tipo de fútbol 7: 1 portero, 4 defensas, 3 medios, 4 delanteros.
const SQUAD = [
  { number: 1, position: 'Portero' },
  { number: 2, position: 'Defensa' },
  { number: 3, position: 'Defensa' },
  { number: 4, position: 'Defensa' },
  { number: 5, position: 'Defensa' },
  { number: 6, position: 'Medio' },
  { number: 8, position: 'Medio' },
  { number: 10, position: 'Medio' },
  { number: 7, position: 'Delantero' },
  { number: 9, position: 'Delantero' },
  { number: 11, position: 'Delantero' },
  { number: 14, position: 'Delantero' },
];

// Tres registros pendientes, en equipos distintos.
const PENDING_TEAMS = ['mezquite', 'furia', 'puerto'];

const MATCH_TIMES = ['9:00', '10:30', '12:00', '13:30'];
const MATCH_VENUES = ['Cancha Central 1', 'Cancha Central 2'];

// PRNG con semilla fija (mulberry32): marcadores, goleadores y tarjetas
// salen igual en cada corrida.
function createRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

// Fecha local en formato YYYY-MM-DD (sin corrimiento por zona horaria).
function toDateISO(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

// Próximo domingo estrictamente posterior a hoy: J6 siempre queda en el
// futuro y J5 (una semana antes) en el pasado, salvo que hoy sea domingo,
// caso en el que J5 cae hoy.
function nextSunday(now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const delta = ((7 - today.getDay()) % 7) || 7;
  return addDays(today, delta);
}

// Nombre inventado único por índice: la combinación nombre/apellido no se
// repite en los 99 jugadores generados.
function inventedName(index) {
  const first = FIRST_NAMES[index % FIRST_NAMES.length];
  const last = LAST_NAMES[(index * 13) % LAST_NAMES.length];
  return `${first} ${last}`;
}

function goalsFromRng(rng) {
  const roll = rng();
  if (roll < 0.18) return 0;
  if (roll < 0.5) return 1;
  if (roll < 0.78) return 2;
  if (roll < 0.93) return 3;
  return 4;
}

// Peso goleador por posición; el 9 es la referencia de ataque de cada equipo,
// así el goleador destacado sale del motor y no de un número forzado.
function scorerWeight(player) {
  if (player.position === 'Portero') return 0;
  if (player.position === 'Defensa') return 1;
  if (player.position === 'Medio') return 2;
  return player.number === 9 ? 16 : 4;
}

function pickWeighted(rng, players, weightOf) {
  const total = players.reduce((sum, player) => sum + weightOf(player), 0);
  let roll = rng() * total;
  for (const player of players) {
    roll -= weightOf(player);
    if (roll < 0) return player;
  }
  return players[players.length - 1];
}

export function createDemoState(now = new Date()) {
  const reference = new Date(now);
  const rng = createRng(20261221);

  const j6Sunday = nextSunday(reference);
  // J1 hace cinco domingos respecto a J6; J7, el domingo siguiente a J6.
  const roundDates = Array.from({ length: 7 }, (_, roundIndex) =>
    addDays(j6Sunday, (roundIndex - 5) * 7),
  );

  const teams = TEAM_SEED.map((team) => {
    const paid = PAYMENT_PLAN[team.id].reduce((sum, amount) => sum + amount, 0);
    return {
      id: team.id,
      name: team.name,
      short: team.short,
      category: team.category,
      color: team.color,
      color2: team.color2,
      shield: team.shield,
      delegate: team.delegate,
      status: 'approved',
      balance: FEE - paid,
      fee: FEE,
    };
  });
  const teamById = new Map(teams.map((team) => [team.id, team]));

  const players = [];
  let nameIndex = 0;
  for (const team of teams) {
    SQUAD.forEach((slot, slotIndex) => {
      players.push({
        id: `${team.id}-p${pad2(slotIndex + 1)}`,
        teamId: team.id,
        name: inventedName(nameIndex),
        number: slot.number,
        position: slot.position,
        status: 'approved',
        attendance: {},
      });
      nameIndex += 1;
    });
    if (PENDING_TEAMS.includes(team.id)) {
      players.push({
        id: `${team.id}-p13`,
        teamId: team.id,
        name: inventedName(nameIndex),
        number: 18,
        position: 'Medio',
        status: 'pending',
        attendance: {},
      });
      nameIndex += 1;
    }
  }
  const approvedByTeam = new Map(
    teams.map((team) => [
      team.id,
      players.filter((player) => player.teamId === team.id && player.status === 'approved'),
    ]),
  );

  // Todos contra todos por método del círculo: 7 jornadas x 4 partidos.
  const matches = [];
  let rotation = DEMO_TEAM_IDS.slice(1);
  for (let roundIndex = 0; roundIndex < 7; roundIndex += 1) {
    const line = [DEMO_TEAM_IDS[0], ...rotation];
    for (let pairIndex = 0; pairIndex < 4; pairIndex += 1) {
      let homeId = line[pairIndex];
      let awayId = line[7 - pairIndex];
      // Alterna la localía para que no siempre le toque al mismo lado.
      if ((roundIndex + pairIndex) % 2 === 1) {
        [homeId, awayId] = [awayId, homeId];
      }
      // J1-J4 completas y 2 de J5 jugados; los otros 2 de J5 ya pasaron
      // pero siguen sin capturar; J6 y J7 son futuras.
      const played = roundIndex < 4 || (roundIndex === 4 && pairIndex < 2);
      const match = {
        id: `m-j${roundIndex + 1}-${pairIndex + 1}`,
        round: `J${roundIndex + 1}`,
        dateISO: toDateISO(roundDates[roundIndex]),
        time: MATCH_TIMES[pairIndex],
        venue: MATCH_VENUES[pairIndex % MATCH_VENUES.length],
        homeId,
        awayId,
        status: played ? 'played' : 'scheduled',
        homeGoals: null,
        awayGoals: null,
        events: [],
        pointsOverride: null,
        history: [],
      };

      if (played) {
        match.homeGoals = goalsFromRng(rng);
        match.awayGoals = goalsFromRng(rng);
        const events = [];
        const sides = [
          { teamId: homeId, goals: match.homeGoals },
          { teamId: awayId, goals: match.awayGoals },
        ];
        for (const side of sides) {
          for (let goal = 0; goal < side.goals; goal += 1) {
            const scorer = pickWeighted(rng, approvedByTeam.get(side.teamId), scorerWeight);
            events.push({
              id: `${match.id}-e${events.length + 1}`,
              kind: 'goal',
              teamId: side.teamId,
              playerId: scorer.id,
              minute: 1 + Math.floor(rng() * 70),
            });
          }
        }
        // Tarjetas: algunas amarillas por partido y una roja ocasional,
        // sin repetir jugador amonestado dentro del mismo partido.
        const carded = new Set();
        const yellowRoll = rng();
        const yellowCount = yellowRoll < 0.25 ? 0 : yellowRoll < 0.65 ? 1 : yellowRoll < 0.9 ? 2 : 3;
        const redCount = rng() < 0.18 ? 1 : 0;
        const cardPlan = [
          ...Array.from({ length: yellowCount }, () => 'yellow'),
          ...Array.from({ length: redCount }, () => 'red'),
        ];
        const scorerIds = new Set(events.map((event) => event.playerId));
        for (const type of cardPlan) {
          const teamId = rng() < 0.5 ? homeId : awayId;
          // La roja no cae en un goleador del partido: nadie marca
          // después de ser expulsado.
          const candidates = approvedByTeam
            .get(teamId)
            .filter(
              (player) =>
                !carded.has(player.id) &&
                (type !== 'red' || !scorerIds.has(player.id)),
            );
          const player = candidates[Math.floor(rng() * candidates.length)];
          carded.add(player.id);
          events.push({
            id: `${match.id}-e${events.length + 1}`,
            kind: type,
            teamId,
            playerId: player.id,
            minute: 1 + Math.floor(rng() * 70),
          });
        }
        events.sort((a, b) => a.minute - b.minute);
        // Reenumera tras ordenar para que los id queden en orden de juego.
        events.forEach((event, eventIndex) => {
          event.id = `${match.id}-e${eventIndex + 1}`;
        });
        match.events = events;
      }

      matches.push(match);
    }
    rotation = [rotation[rotation.length - 1], ...rotation.slice(0, -1)];
  }

  // Versatilidad visible: el primer partido jugado entre categorías
  // distintas con ganador lleva reparto manual de puntos, coherente con
  // el marcador (el ganador se queda con más puntos).
  const crossMatch = matches.find(
    (match) =>
      match.status === 'played' &&
      teamById.get(match.homeId).category !== teamById.get(match.awayId).category &&
      match.homeGoals !== match.awayGoals,
  );
  if (crossMatch) {
    const homeWon = crossMatch.homeGoals > crossMatch.awayGoals;
    crossMatch.pointsOverride = {
      home: homeWon ? 2 : 1,
      away: homeWon ? 1 : 2,
      reason: 'Acuerdo de delegados: partido cruzado, se reparten los puntos',
    };
  }

  // Sanción vigente: sale de la roja más reciente capturada y vence en J6.
  const redEvents = matches
    .filter((match) => match.status === 'played')
    .flatMap((match) =>
      match.events
        .filter((event) => event.type === 'red')
        .map((event) => ({ match, event })),
    );
  const lastRed = redEvents[redEvents.length - 1];
  const sanctionedPlayer = lastRed
    ? players.find((player) => player.id === lastRed.event.playerId)
    : approvedByTeam.get('leones')[4];
  if (lastRed) {
    // El sancionado no aparece en eventos posteriores a su expulsión:
    // esos goles/tarjetas se reasignan a un compañero y el marcador
    // sigue cuadrando.
    const redMatchIndex = matches.indexOf(lastRed.match);
    const teammates = approvedByTeam
      .get(sanctionedPlayer.teamId)
      .filter((player) => player.id !== sanctionedPlayer.id);
    const replacementScorer = teammates.reduce((best, player) =>
      scorerWeight(player) > scorerWeight(best) ? player : best,
    );
    for (const match of matches.slice(redMatchIndex + 1)) {
      for (const event of match.events) {
        if (event.playerId !== sanctionedPlayer.id) continue;
        if (event.type === 'goal') {
          event.playerId = replacementScorer.id;
        } else {
          const cardedIds = new Set(
            match.events
              .filter((other) => other.type !== 'goal')
              .map((other) => other.playerId),
          );
          const replacement = teammates.find((player) => !cardedIds.has(player.id));
          if (replacement) event.playerId = replacement.id;
        }
      }
    }
  }
  const sanctions = [
    {
      id: 'sancion-1',
      playerId: sanctionedPlayer.id,
      teamId: sanctionedPlayer.teamId,
      kind: 'suspension',
      reason: lastRed
        ? `Tarjeta roja en la ${lastRed.match.round}; cumple su suspensión hasta la J6.`
        : 'Suspensión por acumulación de tarjetas; cumple hasta la J6.',
      status: 'active',
      until: toDateISO(roundDates[5]),
    },
  ];

  // Objeción abierta sobre un partido ya jugado de J4.
  const objectedMatch = matches.find((match) => match.round === 'J4');
  const objections = [
    {
      id: 'objecion-1',
      teamId: objectedMatch.awayId,
      matchId: objectedMatch.id,
      reason: 'Solicita revisión de un gol anulado en el segundo tiempo.',
      status: 'open',
      response: '',
      history: [],
    },
  ];

  const payments = [];
  for (const team of teams) {
    PAYMENT_PLAN[team.id].forEach((amount, paymentIndex) => {
      payments.push({
        id: `pago-${team.id}-${paymentIndex + 1}`,
        teamId: team.id,
        amount,
        // Primer abono antes de la J1; el segundo, rumbo a la J2.
        dateISO: toDateISO(addDays(roundDates[paymentIndex], paymentIndex === 0 ? -4 : -3)),
        method: paymentIndex === 0 ? 'transferencia' : 'efectivo',
        note:
          amount === FEE ? 'Inscripción del torneo Apertura' : 'Abono de inscripción',
      });
    });
  }

  // Asistencia de Leones del Valle para su partido de J6:
  // 9 confirmados, 1 que no va y 2 sin marcar.
  const leonesNextMatch = matches.find(
    (match) =>
      match.round === 'J6' && (match.homeId === 'leones' || match.awayId === 'leones'),
  );
  approvedByTeam.get('leones').forEach((player, playerIndex) => {
    if (playerIndex < 9) player.attendance[leonesNextMatch.id] = 'yes';
    else if (playerIndex === 9) player.attendance[leonesNextMatch.id] = 'no';
  });

  return {
    version: 1,
    example: true,
    league: {
      name: 'Liga La Central',
      slug: 'la-central',
      logoText: 'LC',
      colors: { primary: '#14532d', accent: '#c9a227' },
      days: 'Domingos',
      venue: 'Cancha Central',
      whatsapp: '',
      rules:
        'Fútbol 7 los domingos. Cada equipo registra hasta 12 jugadores; ' +
        'el jugador debe llegar 15 minutos antes y presentar su credencial. ' +
        'Tres amarillas acumuladas o una roja directa implican un partido de suspensión.',
      info:
        'Liga de ejemplo para conocer Mi Liga: tabla, calendario, goleadores ' +
        'y saldos con datos inventados. Los partidos entre categorías pueden ' +
        'repartir puntos por acuerdo entre los equipos.',
      privacy: { scorers: 'full', minors: false, showVenue: true },
    },
    tournament: {
      name: 'Apertura',
      format: 7,
      ptsWin: 3,
      ptsDraw: 1,
      ptsLoss: 0,
      tiebreakers: ['dg', 'gf', 'wins', 'gc_low', 'fairplay', 'alpha'],
      crossPoints: 'manual',
      categories: [
        { id: 'A', name: 'Categoría A' },
        { id: 'B', name: 'Categoría B' },
      ],
    },
    teams,
    players,
    matches,
    sanctions,
    objections,
    payments,
    admins: [
      {
        id: 'admin-1',
        name: 'Organizador de ejemplo',
        role: 'super',
        perms: [
          'equipos',
          'torneos',
          'calendario',
          'resultados',
          'sanciones',
          'finanzas',
          'registro',
          'ajustes',
        ],
      },
    ],
    audit: [],
  };
}
