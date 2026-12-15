import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getRounds,
  orderQualifying,
  getDriverRounds,
  getDriverStandings,
  getTeamStandings,
  getSeasonSummary,
  getRecentForm,
  getPointsByRound,
  getHeadToHead,
  getPositionsGained,
} from "./premium.ts";
import type { SeasonData } from "./premium.ts";

// Temporada de prueba:
// - rA (ronda 1, completa): d1 P1, d2 P2, d3 DNF (vía raceEntries). d2 sale 2º en parrilla por penalización.
// - rB (ronda 2, puntos dobles, completa): d2 P1, d1 P2 con vuelta rápida, d3 P3.
// - rC (ronda 3, sin resultado): pendiente.
// - rP: pretemporada, ignorada.
// - d4 es Expiloto: fuera de clasificaciones.
const data: SeasonData = {
  teams: [
    { _id: "t1", championshipCode: "C", name: "Alpha", color: "#111111" },
    { _id: "t2", championshipCode: "C", name: "Beta", color: "#222222" },
  ],
  drivers: [
    { _id: "d1", championshipCode: "C", name: "Ana", teamId: "t1", number: 1, estado: "Titular" },
    { _id: "d2", championshipCode: "C", name: "Bruno", teamId: "t1", number: 2, estado: "Titular" },
    { _id: "d3", championshipCode: "C", name: "Carla", teamId: "t2", number: 3, estado: "Reserva" },
    { _id: "d4", championshipCode: "C", name: "Diego", teamId: "t2", number: 4, estado: "Expiloto" },
  ],
  races: [
    { _id: "rC", championshipCode: "C", circuitId: "c3", order: 3, isSprint: false, isRain: false },
    { _id: "rP", championshipCode: "C", circuitId: "pre", order: 0, isSprint: false, isRain: false, isPreseason: true },
    { _id: "rA", championshipCode: "C", circuitId: "c1", order: 1, isSprint: false, isRain: false },
    { _id: "rB", championshipCode: "C", circuitId: "c2", order: 2, isSprint: false, isRain: false, isDoublePoints: true },
  ],
  results: [
    {
      championshipCode: "C",
      raceId: "rA",
      qualifying: [
        { driverId: "d1", time: "1:28.453" },
        { driverId: "d2", time: "1:28.100", penaltySeconds: 5 },
        { driverId: "d3", time: "1:29.000", status: "DSQ" },
      ],
      race: ["d1", "d2", "d3"],
      raceEntries: [
        { driverId: "d1", baseTime: "1:30.000", status: "OK" },
        { driverId: "d2", baseTime: "1:31.000", status: "OK" },
        { driverId: "d3", baseTime: "--:--", status: "DNF" },
      ],
    },
    {
      championshipCode: "C",
      raceId: "rB",
      qualifying: [
        { driverId: "d3", time: "1:27.000" },
        { driverId: "d2", time: "1:27.900" },
        { driverId: "d1", time: "1:28.000" },
      ],
      race: ["d2", "d1", "d3"],
      fastestLap: "d1",
    },
  ],
};

// Sin la ronda 2: solo queda una carrera completada.
const onlyRoundOne: SeasonData = {
  ...data,
  results: data.results.filter((result) => result.raceId !== "rB"),
};

describe("getRounds", () => {
  it("excluye pretemporada y numera las carreras por orden", () => {
    const rounds = getRounds(data);
    assert.deepEqual(rounds.map((round) => round.raceId), ["rA", "rB", "rC"]);
    assert.deepEqual(rounds.map((round) => round.round), [1, 2, 3]);
    assert.deepEqual(rounds.map((round) => round.completed), [true, true, false]);
    assert.deepEqual(rounds.map((round) => round.isDoublePoints), [false, true, false]);
  });
});

describe("orderQualifying", () => {
  it("aplica penalización y coloca a los descalificados al final", () => {
    const ordered = orderQualifying(data.results[0].qualifying);
    assert.deepEqual(ordered.map((row) => row.driverId), ["d1", "d2", "d3"]);
    assert.deepEqual(ordered.map((row) => row.status), ["OK", "OK", "DSQ"]);
    // 1:28.100 + 5 s de penalización = 93.1 s, por detrás de 1:28.453
    assert.ok(Math.abs((ordered[1].seconds ?? NaN) - 93.1) < 1e-9);
  });

  it("acepta coma decimal y deja los tiempos ilegibles tras los legibles", () => {
    const ordered = orderQualifying([
      { driverId: "x", time: "--:--" },
      { driverId: "y", time: "1:30,500" },
      { driverId: "z", time: "1:29.000", status: "DSQ" },
      { driverId: "w", time: "1:29.900" },
    ]);
    assert.deepEqual(ordered.map((row) => row.driverId), ["w", "y", "x", "z"]);
    assert.equal(ordered[1].seconds, 90.5);
    assert.equal(ordered[2].seconds, null);
  });
});

describe("getDriverRounds", () => {
  it("calcula parrilla, puesto, puntos y vuelta rápida de un piloto", () => {
    const rounds = getDriverRounds(data, "d1");
    assert.equal(rounds.length, 2);
    assert.deepEqual(
      { grid: rounds[0].grid, finish: rounds[0].finish, status: rounds[0].status, points: rounds[0].points },
      { grid: 1, finish: 1, status: "OK", points: 25 }
    );
    assert.ok(Math.abs((rounds[0].qualiSeconds ?? NaN) - 88.453) < 1e-9);
    assert.deepEqual(
      { grid: rounds[1].grid, finish: rounds[1].finish, points: rounds[1].points, fastestLap: rounds[1].fastestLap },
      { grid: 3, finish: 2, points: 38, fastestLap: true }
    );
    assert.equal(rounds[1].isDoublePoints, true);
    assert.equal(rounds[1].teamId, "t1");
  });

  it("usa la penalización en la parrilla del piloto penalizado", () => {
    const d2 = getDriverRounds(data, "d2");
    assert.equal(d2[0].grid, 2);
    assert.ok(Math.abs((d2[0].qualiSeconds ?? NaN) - 93.1) < 1e-9);
  });

  it("marca DNF sin puesto y sin puntos, y DSQ sin parrilla", () => {
    const d3 = getDriverRounds(data, "d3");
    assert.deepEqual(
      { grid: d3[0].grid, finish: d3[0].finish, status: d3[0].status, points: d3[0].points },
      { grid: null, finish: null, status: "DNF", points: 0 }
    );
    assert.deepEqual(
      { grid: d3[1].grid, finish: d3[1].finish, status: d3[1].status, points: d3[1].points },
      { grid: 1, finish: 3, status: "OK", points: 30 }
    );
  });

  it("marca DNS cuando el piloto no está en la carrera", () => {
    const d4 = getDriverRounds(data, "d4");
    assert.equal(d4.length, 2);
    for (const round of d4) {
      assert.deepEqual(
        { grid: round.grid, finish: round.finish, status: round.status, points: round.points, qualiSeconds: round.qualiSeconds },
        { grid: null, finish: null, status: "DNS", points: 0, qualiSeconds: null }
      );
    }
  });
});

describe("standings", () => {
  it("ordena pilotos por puntos y excluye Expiloto", () => {
    const standings = getDriverStandings(data);
    assert.deepEqual(standings.map((row) => row.id), ["d2", "d1", "d3"]);
    assert.deepEqual(standings.map((row) => row.points), [68, 63, 30]);
    assert.deepEqual(standings.map((row) => row.wins), [1, 1, 0]);
    assert.deepEqual(standings.map((row) => row.podiums), [2, 2, 1]);
    assert.deepEqual(standings.map((row) => row.position), [1, 2, 3]);
  });

  it("respeta uptoRound", () => {
    const standings = getDriverStandings(data, 1);
    assert.deepEqual(standings.map((row) => row.id), ["d1", "d2", "d3"]);
    assert.deepEqual(standings.map((row) => row.points), [25, 18, 0]);
  });

  it("suma puntos de escudería", () => {
    const teams = getTeamStandings(data);
    assert.deepEqual(teams.map((row) => row.id), ["t1", "t2"]);
    assert.deepEqual(teams.map((row) => row.points), [131, 30]);
    assert.deepEqual(teams.map((row) => row.wins), [2, 0]);
    assert.deepEqual(teams.map((row) => row.podiums), [4, 1]);
  });
});

describe("getSeasonSummary", () => {
  it("calcula líder, huecos y cambio de posición del primero", () => {
    const summary = getSeasonSummary(data, "d2");
    assert.ok(summary);
    assert.deepEqual(
      {
        position: summary.position,
        positionChange: summary.positionChange,
        aboveId: summary.aboveId,
        gapToAbove: summary.gapToAbove,
        belowId: summary.belowId,
        gapToBelow: summary.gapToBelow,
        leaderId: summary.leaderId,
        gapToLeader: summary.gapToLeader,
      },
      {
        position: 1,
        positionChange: 1,
        aboveId: null,
        gapToAbove: null,
        belowId: "d1",
        gapToBelow: 5,
        leaderId: "d2",
        gapToLeader: 0,
      }
    );
    assert.deepEqual(
      { wins: summary.wins, podiums: summary.podiums, avgFinish: summary.avgFinish, dnfs: summary.dnfs, bestFinish: summary.bestFinish, racesDone: summary.racesDone },
      { wins: 1, podiums: 2, avgFinish: 1.5, dnfs: 0, bestFinish: 1, racesDone: 2 }
    );
  });

  it("calcula huecos y cambio negativo en el segundo", () => {
    const summary = getSeasonSummary(data, "d1");
    assert.ok(summary);
    assert.equal(summary.position, 2);
    assert.equal(summary.positionChange, -1);
    assert.equal(summary.aboveId, "d2");
    assert.equal(summary.gapToAbove, 5);
    assert.equal(summary.belowId, "d3");
    assert.equal(summary.gapToBelow, 33);
    assert.equal(summary.gapToLeader, 5);
  });

  it("cuenta DNF, media y mejor puesto del tercero", () => {
    const summary = getSeasonSummary(data, "d3");
    assert.ok(summary);
    assert.equal(summary.position, 3);
    assert.equal(summary.positionChange, 0);
    assert.equal(summary.aboveId, "d1");
    assert.equal(summary.gapToAbove, 33);
    assert.equal(summary.belowId, null);
    assert.equal(summary.gapToBelow, null);
    assert.equal(summary.avgFinish, 3);
    assert.equal(summary.dnfs, 1);
    assert.equal(summary.bestFinish, 3);
    assert.equal(summary.racesDone, 2);
  });

  it("da cambio 0 con menos de dos rondas completadas y null si no existe", () => {
    const summary = getSeasonSummary(onlyRoundOne, "d2");
    assert.ok(summary);
    assert.equal(summary.positionChange, 0);
    assert.equal(getSeasonSummary(data, "no-existe"), null);
  });
});

describe("getRecentForm", () => {
  it("devuelve las últimas rondas en orden cronológico con etiquetas", () => {
    assert.deepEqual(getRecentForm(data, "d1"), [
      { round: 1, circuitId: "c1", label: "P1" },
      { round: 2, circuitId: "c2", label: "P2" },
    ]);
    assert.deepEqual(getRecentForm(data, "d3", 1), [{ round: 2, circuitId: "c2", label: "P3" }]);
    assert.deepEqual(
      getRecentForm(data, "d3").map((item) => item.label),
      ["DNF", "P3"]
    );
    assert.deepEqual(
      getRecentForm(data, "d4").map((item) => item.label),
      ["DNS", "DNS"]
    );
  });
});

describe("getPointsByRound", () => {
  it("incluye rondas futuras con puntos null", () => {
    assert.deepEqual(getPointsByRound(data, "d1"), [
      { round: 1, circuitId: "c1", points: 25, dnf: false, isDoublePoints: false },
      { round: 2, circuitId: "c2", points: 38, dnf: false, isDoublePoints: true },
      { round: 3, circuitId: "c3", points: null, dnf: false, isDoublePoints: false },
    ]);
  });

  it("marca los DNF", () => {
    const points = getPointsByRound(data, "d3");
    assert.equal(points[0].dnf, true);
    assert.equal(points[0].points, 0);
    assert.equal(points[1].dnf, false);
    assert.equal(points[1].points, 30);
  });
});

describe("getHeadToHead", () => {
  it("cuenta duelos entre dos pilotos y el signo del hueco de qualy", () => {
    const h2h = getHeadToHead(data, "d1", "d2");
    assert.deepEqual(h2h.qualifying, [1, 1]);
    assert.deepEqual(h2h.race, [1, 1]);
    assert.deepEqual(h2h.points, [63, 68]);
    assert.deepEqual(h2h.fastestLaps, [1, 0]);
    assert.equal(h2h.rows.length, 2);
    assert.equal(h2h.rows[0].ahead, "a");
    assert.equal(h2h.rows[0].aGrid, 1);
    assert.equal(h2h.rows[0].bGrid, 2);
    assert.equal(h2h.rows[1].ahead, "b");
    // d1 es más rápido en media (negativo = A más rápido)
    assert.ok(h2h.avgQualiGap !== null && h2h.avgQualiGap < 0);
  });

  it("un grid nulo pierde y un clasificado gana a un no clasificado", () => {
    const h2h = getHeadToHead(data, "d3", "d1");
    assert.deepEqual(h2h.qualifying, [1, 1]);
    assert.deepEqual(h2h.race, [0, 2]);
    assert.equal(h2h.rows[0].aGrid, null);
    assert.equal(h2h.rows[0].ahead, "b");
    // Solo la ronda 2 tiene tiempos en ambos: 87.0 - 88.0
    assert.equal(h2h.avgQualiGap, -1);
  });

  it("respeta lastN", () => {
    const h2h = getHeadToHead(data, "d1", "d2", 1);
    assert.equal(h2h.rows.length, 1);
    assert.equal(h2h.rows[0].round, 2);
  });
});

describe("getPositionsGained", () => {
  it("suma posiciones ganadas y guarda la mejor ronda", () => {
    const gained = getPositionsGained(data);
    assert.equal(gained.some((row) => row.driverId === "d4"), false);
    const byId = new Map(gained.map((row) => [row.driverId, row]));

    assert.equal(byId.get("d1")?.total, 1);
    assert.deepEqual(byId.get("d1")?.best, { round: 2, circuitId: "c2", from: 3, to: 2, gained: 1 });

    assert.equal(byId.get("d2")?.total, 1);
    assert.equal(byId.get("d2")?.best?.round, 2);

    assert.equal(byId.get("d3")?.total, -2);
    assert.deepEqual(byId.get("d3")?.best, { round: 2, circuitId: "c2", from: 1, to: 3, gained: -2 });

    assert.equal(gained[gained.length - 1].driverId, "d3");
  });
});
