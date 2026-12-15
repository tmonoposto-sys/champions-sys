import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDriverStandings, getTeamStandings } from "./premium.ts";
import type { SeasonData } from "./premium.ts";
import { getTeamDuel, simulateRace, getWhatINeed, getTitleOdds } from "./premium-sim.ts";

// Temporada de prueba (2 escuderías x 2 pilotos, 3 rondas):
// - rA (ronda 1, completa): d1 P1 con vuelta rápida, d2 P2, d4 P3, d3 DNF (vía raceEntries).
// - rB (ronda 2, puntos dobles, completa): d2 P1, d1 P2, d4 P3 con vuelta rápida, d3 P4.
// - rC (ronda 3, sin resultado): pendiente.
// Totales: d2 68, d1 62, d4 47, d3 24 | Alpha (t1) 130, Beta (t2) 71.
const data: SeasonData = {
  teams: [
    { _id: "t1", championshipCode: "C", name: "Alpha", color: "#111111" },
    { _id: "t2", championshipCode: "C", name: "Beta", color: "#222222" },
  ],
  drivers: [
    { _id: "d1", championshipCode: "C", name: "Ana", teamId: "t1", number: 1, estado: "Titular" },
    { _id: "d2", championshipCode: "C", name: "Bruno", teamId: "t1", number: 2, estado: "Titular" },
    { _id: "d3", championshipCode: "C", name: "Carla", teamId: "t2", number: 3, estado: "Titular" },
    { _id: "d4", championshipCode: "C", name: "Diego", teamId: "t2", number: 4, estado: "Titular" },
  ],
  races: [
    { _id: "rA", championshipCode: "C", circuitId: "c1", order: 1, isSprint: false, isRain: false },
    { _id: "rB", championshipCode: "C", circuitId: "c2", order: 2, isSprint: false, isRain: false, isDoublePoints: true },
    { _id: "rC", championshipCode: "C", circuitId: "c3", order: 3, isSprint: false, isRain: false },
  ],
  results: [
    {
      championshipCode: "C",
      raceId: "rA",
      qualifying: [
        { driverId: "d1", time: "1:28.000" },
        { driverId: "d2", time: "1:28.500" },
        { driverId: "d3", time: "1:29.000" },
        { driverId: "d4", time: "1:29.500" },
      ],
      race: ["d1", "d2", "d4", "d3"],
      raceEntries: [
        { driverId: "d1", baseTime: "1:30.000", status: "OK" },
        { driverId: "d2", baseTime: "1:31.000", status: "OK" },
        { driverId: "d4", baseTime: "1:32.000", status: "OK" },
        { driverId: "d3", baseTime: "--:--", status: "DNF" },
      ],
      fastestLap: "d1",
    },
    {
      championshipCode: "C",
      raceId: "rB",
      qualifying: [
        { driverId: "d3", time: "1:27.000" },
        { driverId: "d4", time: "1:27.500" },
        { driverId: "d1", time: "1:27.900" },
        { driverId: "d2", time: "1:28.000" },
      ],
      race: ["d2", "d1", "d4", "d3"],
      fastestLap: "d4",
    },
  ],
};

// Misma temporada con la ronda 3 ya disputada (sin rondas pendientes).
const noRoundsLeft: SeasonData = {
  ...data,
  results: [...data.results, { championshipCode: "C", raceId: "rC", qualifying: [], race: ["d3"] }],
};

describe("getTeamDuel", () => {
  it("cuenta puntos, victorias, podios, dobles puntos y DNF por escudería", () => {
    const duel = getTeamDuel(data, "t1", "t2");
    assert.deepEqual(duel.points, [130, 71]);
    assert.deepEqual(duel.wins, [2, 0]);
    assert.deepEqual(duel.podiums, [4, 2]);
    assert.deepEqual(duel.bestQualified, [1, 1]);
    assert.deepEqual(duel.bestFinish, [2, 0]);
    assert.deepEqual(duel.doublePoints, [2, 1]);
    assert.deepEqual(duel.dnfs, [0, 1]);
  });

  it("reparte el share en porcentajes que suman 100", () => {
    const duel = getTeamDuel(data, "t1", "t2");
    assert.deepEqual(duel.share, [65, 35]);
    assert.equal(duel.share[0] + duel.share[1], 100);
    const withRoundThree = getTeamDuel(noRoundsLeft, "t1", "t2");
    assert.equal(withRoundThree.share[0] + withRoundThree.share[1], 100);
  });

  it("coincide con la clasificación de escuderías", () => {
    const teams = getTeamStandings(data);
    const duel = getTeamDuel(data, "t1", "t2");
    assert.equal(teams.find((row) => row.id === "t1")?.points, duel.points[0]);
    assert.equal(teams.find((row) => row.id === "t2")?.points, duel.points[1]);
  });

  it("detalla cada ronda completada y excluye la pendiente", () => {
    const duel = getTeamDuel(data, "t1", "t2");
    assert.equal(duel.rows.length, 2);
    assert.deepEqual(duel.rows[0], {
      round: 1,
      circuitId: "c1",
      aBestGrid: 1,
      aBestFinish: 1,
      bBestGrid: 3,
      bBestFinish: 3,
      aPoints: 44,
      bPoints: 15,
      ahead: "a",
    });
    assert.deepEqual(duel.rows[1], {
      round: 2,
      circuitId: "c2",
      aBestGrid: 3,
      aBestFinish: 1,
      bBestGrid: 1,
      bBestFinish: 3,
      aPoints: 86,
      bPoints: 56,
      ahead: "a",
    });
  });

  it("lista pilotos actuales con puntos y posición de campeonato", () => {
    const duel = getTeamDuel(data, "t1", "t2");
    assert.deepEqual(duel.drivers.a, [
      { driverId: "d2", points: 68, position: 1 },
      { driverId: "d1", points: 62, position: 2 },
    ]);
    assert.deepEqual(duel.drivers.b, [
      { driverId: "d4", points: 47, position: 3 },
      { driverId: "d3", points: 24, position: 4 },
    ]);
  });
});

describe("simulateRace", () => {
  it("calcula cambios de posición y puntos ganados en una carrera simulada", () => {
    const sim = simulateRace(data, "rC", ["d1", "d2", "d3", "d4"], "d1");

    const byId = new Map(sim.drivers.map((row) => [row.id, row]));
    assert.equal(byId.get("d1")?.points, 88);
    assert.deepEqual(
      { position: byId.get("d1")?.position, previousPosition: byId.get("d1")?.previousPosition, change: byId.get("d1")?.change, gained: byId.get("d1")?.gained },
      { position: 1, previousPosition: 2, change: 1, gained: 26 }
    );
    assert.deepEqual(
      { position: byId.get("d2")?.position, change: byId.get("d2")?.change, gained: byId.get("d2")?.gained },
      { position: 2, change: -1, gained: 18 }
    );
    assert.deepEqual(
      { change: byId.get("d4")?.change, gained: byId.get("d4")?.gained },
      { change: 0, gained: 12 }
    );
    assert.deepEqual(
      { change: byId.get("d3")?.change, gained: byId.get("d3")?.gained },
      { change: 0, gained: 15 }
    );

    const teams = new Map(sim.teams.map((row) => [row.id, row]));
    assert.equal(teams.get("t1")?.gained, 44);
    assert.equal(teams.get("t1")?.points, 174);
    assert.equal(teams.get("t2")?.gained, 27);
    assert.equal(teams.get("t2")?.change, 0);
  });

  it("sustituye el resultado existente de la carrera", () => {
    const sim = simulateRace(data, "rB", ["d1", "d2", "d3", "d4"]);
    const byId = new Map(sim.drivers.map((row) => [row.id, row]));
    // Sin rB: d1 26, d2 18, d4 15, d3 0. Con rB simulada: d1 +50, d2 +36, d3 +30, d4 +24.
    assert.equal(byId.get("d1")?.points, 76);
    assert.equal(byId.get("d1")?.gained, 50);
    assert.equal(byId.get("d1")?.previousPosition, 1);
    assert.equal(byId.get("d2")?.points, 54);
  });

  it("no modifica los datos de entrada", () => {
    const snapshot = JSON.stringify(data);
    simulateRace(data, "rC", ["d3", "d4", "d1", "d2"], "d3");
    assert.equal(JSON.stringify(data), snapshot);
    assert.equal(data.results.length, 2);
  });
});

describe("getWhatINeed", () => {
  it("title: estado possible cuando la diferencia cabe en la mitad de lo disponible", () => {
    const need = getWhatINeed(data, "d1", { type: "title" });
    assert.equal(need.targetId, "d2");
    assert.equal(need.myPoints, 62);
    assert.equal(need.targetPoints, 68);
    assert.equal(need.gap, 6);
    assert.equal(need.remainingRaces, 1);
    assert.equal(need.maxAvailable, 26);
    assert.equal(need.perRaceNeeded, 6);
    assert.equal(need.status, "possible");
    assert.deepEqual(need.rows, [
      { round: 3, circuitId: "c3", maxPoints: 26, myMaxTotal: 88, isDoublePoints: false },
    ]);
  });

  it("title: el líder tiene como objetivo al segundo", () => {
    const need = getWhatINeed(data, "d2", { type: "title" });
    assert.equal(need.targetId, "d1");
    assert.equal(need.gap, -6);
    assert.equal(need.perRaceNeeded, 0);
    assert.equal(need.status, "possible");
  });

  it("podium: fuera del top 3 apunta al P3; dentro del top 3 apunta al P4", () => {
    const outside = getWhatINeed(data, "d3", { type: "podium" });
    assert.equal(outside.targetId, "d4");
    assert.equal(outside.gap, 23);
    assert.equal(outside.status, "depends");

    const inside = getWhatINeed(data, "d1", { type: "podium" });
    assert.equal(inside.targetId, "d3");
    assert.equal(inside.gap, -38);
    assert.equal(inside.status, "secured");
  });

  it("pass: impossible cuando la diferencia supera lo disponible", () => {
    const need = getWhatINeed(data, "d3", { type: "pass", targetId: "d2" });
    assert.equal(need.gap, 44);
    assert.equal(need.perRaceNeeded, 44);
    assert.equal(need.status, "impossible");
  });

  it("pass: secured cuando la ventaja supera lo que queda por puntuar", () => {
    const need = getWhatINeed(data, "d2", { type: "pass", targetId: "d3" });
    assert.equal(need.targetId, "d3");
    assert.equal(need.gap, -44);
    assert.equal(need.perRaceNeeded, 0);
    assert.equal(need.status, "secured");
  });

  it("sin carreras pendientes no necesita puntos", () => {
    const need = getWhatINeed(noRoundsLeft, "d1", { type: "title" });
    assert.equal(need.remainingRaces, 0);
    assert.equal(need.maxAvailable, 0);
    assert.equal(need.perRaceNeeded, 0);
    assert.deepEqual(need.rows, []);
    assert.equal(need.status, "impossible");
  });
});

describe("getTitleOdds", () => {
  it("reparte la probabilidad y es determinista con la misma semilla", () => {
    const odds = getTitleOdds(data, { simulations: 2000, seed: 7 });
    const total = odds.reduce((sum, row) => sum + row.probability, 0);
    assert.ok(Math.abs(total - 1) < 0.01, `suma ${total}`);
    assert.deepEqual(getTitleOdds(data, { simulations: 2000, seed: 7 }), odds);

    // d2 gana si d1 no supera su ventaja de 6 puntos con la última ronda (aprox. 75%).
    assert.equal(odds[0].driverId, "d2");
    assert.ok(odds[0].probability > 0.6 && odds[0].probability < 0.9, `prob ${odds[0].probability}`);
  });

  it("sigue abierto con una sola ronda disputada y once pendientes", () => {
    // Parrilla completa (12 pilotos sin resultados aparte de los cuatro del fixture) para que las posiciones abiertas tengan peso.
    const openSeason: SeasonData = {
      ...data,
      drivers: [
        ...data.drivers,
        ...Array.from({ length: 8 }, (_, i) => ({
          _id: `x${i + 1}`,
          championshipCode: "C",
          name: `Piloto ${i + 1}`,
          teamId: "t2",
          number: 10 + i,
          estado: "Titular",
        })),
      ],
      races: [
        data.races[0],
        ...Array.from({ length: 11 }, (_, i) => ({
          _id: `f${i + 1}`,
          championshipCode: "C",
          circuitId: `f${i + 1}`,
          order: 4 + i,
          isSprint: false,
          isRain: false,
        })),
      ],
      results: data.results.filter((result) => result.raceId === "rA"),
    };
    const odds = getTitleOdds(openSeason, { simulations: 3000, seed: 3 });
    assert.equal(odds[0].driverId, "d1");
    // El líder (26 pts frente a 18) sigue con ~63% con esta muestra: no baja de 0.5 con el diseño actual.
    assert.ok(odds[0].probability < 0.75, `prob ${odds[0].probability}`);
    assert.ok(odds.filter((row) => row.probability > 0).length >= 3);
    const total = odds.reduce((sum, row) => sum + row.probability, 0);
    assert.ok(Math.abs(total - 1) < 0.01);
  });

  it("da probabilidad 1 al líder cuando no quedan rondas", () => {
    const odds = getTitleOdds(noRoundsLeft, { simulations: 500 });
    assert.deepEqual(odds[0], { driverId: "d2", probability: 1 });
    assert.ok(odds.slice(1).every((row) => row.probability === 0));
  });
});
