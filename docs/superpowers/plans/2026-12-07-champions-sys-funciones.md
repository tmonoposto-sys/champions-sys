# Plan de implementación: funciones nuevas de Monoposto Champions

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Puntos dobles, escudería por carrera, temporadas, inscripción por pasos y sectores de clasificación.

**Architecture:** Las reglas (puntos, números, sectores) pasan a módulos puros en `shared/`, que usan el frontend y el backend. Los datos se separan por temporada (`seasonId`) y cada resultado guarda la escudería de cada piloto. Una migración convierte los datos actuales en la Temporada 1.

**Tech Stack:** React 18 + Vite + TypeScript + shadcn/ui, Express + MongoDB (driver 6), `node --test`, `mongodb-memory-server` (solo pruebas).

**Spec:** `DESIGN.md` (diseño y reglas) y `docs/referencias/` (pantallas de Stitch).

## Global Constraints

- Interfaz en español. Colores, tipografía y componentes según `DESIGN.md`.
- Puntos: carrera `25,18,15,12,10,8,6,4,2,1`; sprint `8,7,6,5,4,3,2,1`; vuelta rápida `1` (clasificado en el top 10). Puntos dobles multiplica todo por 2.
- Número de piloto del 2 al 99, único por temporada. El 1 solo para el campeón de la última temporada cerrada y nunca por el enlace público.
- Máximo 2 titulares por escudería al inscribirse; el siguiente entra como `Reserva`.
- La base de producción no se toca durante el desarrollo (Task 0).
- Rama `feature/temporadas-y-registro`. Commits locales; `push` y despliegue solo con aprobación de David.
- Endpoints nuevos de admin validan `username` igual que `resetData`. La autenticación real queda fuera de este plan.

## Review Focus

1. Dos personas envían el mismo número a la vez: una entra, la otra vuelve al paso 3 con el aviso (Task 7).
2. Datos actuales con números repetidos, `0` o `1`: la migración los reporta y no falla (Task 4).
3. Corregir un resultado viejo después de un cambio de escudería conserva la escudería de ese día (Task 3).
4. "Reiniciar resultados" no borra temporadas cerradas (Task 4).
5. Una carrera con solo clasificación cargada sigue contando como pendiente (Task 1).

## Referencias: ajustes al implementar

- Se mantiene: franja de resumen, dos torres, calendario con `×2`, ficha con barra de puntos por escudería.
- La placa usa el color del piloto; si no tiene, el de su escudería.
- No se copian los degradados del fondo del calendario.
- El diálogo "Cambiar de escudería" vive en el admin, no en la ficha pública.
- Todas las pantallas tienen referencia (`01` a `07`).
- El enlace de inscripción **no** es el que muestra `05-temporadas-lista` (`/inscripcion/temporada-1`): es `/{CODIGO}/inscripcion`.
- `04-registro-avisos-numero` sirve para los avisos (rojo: ocupado; dorado: el 1). La estructura es la de 4 pasos, con `Atrás` / `Siguiente`.
- En `06-carga-sectores` hay una pestaña "Vuelta rápida": no se crea; sigue dentro de "Carrera", que es donde se guarda.
- Menú lateral del admin: el activo se marca con una barra roja a la izquierda, como en `05` y `06`.

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `shared/scoring.js` (+ `.d.ts`) | Orden de llegada, puntos, tablas, escudería por carrera |
| `shared/registration.js` (+ `.d.ts`) | Reglas de número, nombre, color y pasos |
| `shared/sectors.js` (+ `.d.ts`) | Tiempos de sector, mejores y comparación |
| `backend/src/app.js` | App Express sin `listen`, para pruebas |
| `backend/src/lib/seasons.js` | Resolver temporada y bloquear escrituras en cerradas |
| `backend/src/controllers/{seasons,registration}Controller.js` | Temporadas e inscripción |
| `backend/scripts/migrate-seasons.js` | Datos actuales a Temporada 1 |
| `backend/test/*.test.js` | Pruebas de endpoints |
| `src/components/{NumberPlate,TimingTower}.tsx` | Placa de dorsal y torre |
| `src/pages/public/{RegistrationPage,PublicDriverProfile,PublicChampions,PublicSectors}.tsx` | Vistas nuevas |
| `src/pages/admin/SeasonsPage.tsx` | Temporadas |

---

### Task 0: Entorno seguro y pruebas

**Files:** Modify `backend/src/config/database.js`, `backend/src/index.js`, `backend/package.json`, `package.json`, `vite.config.ts`, `tsconfig.app.json`, `Dockerfile`. Create `backend/src/app.js`, `backend/test/helpers.js`, `backend/test/health.test.js`.

**Interfaces:** Produces `app` (default export de `app.js`); `startTestServer(): Promise<{ url, post(path, body): Promise<{status, body}>, db, stop() }>`; alias `@shared/*` → `shared/*`; scripts `npm run test:shared` (`node --test shared/`) y `npm --prefix backend test` (`node --test test/`).

- [ ] **Step 1:** Crear la rama; `npm run install:all`; anotar el resultado actual de `npm run build` y `npx tsc -p tsconfig.app.json --noEmit` como línea base.
- [ ] **Step 2:** `database.js` usa `process.env.MONGODB_DB || 'f1championship'`. Para desarrollo local, `backend/.env` apunta a `MONGODB_DB=f1championship_dev`.
- [ ] **Step 3:** Mover la app a `app.js`; `index.js` solo conecta y escucha.
- [ ] **Step 4:** Agregar `mongodb-memory-server` como devDependency del backend, y en `Dockerfile` cambiar el segundo `npm install` por `npm install --omit=dev`.
- [ ] **Step 5:** Prueba de humo:

```js
test('health responde OK', async () => {
  const server = await startTestServer();
  const res = await fetch(`${server.url}/api/health`);
  assert.equal(res.status, 200);
  await server.stop();
});
```

- [ ] **Step 6:** `npm --prefix backend test` → PASS. Commit `chore: entorno de pruebas y base separada`.

### Task 1: Un solo cálculo de puntos

Hoy hay tres copias (`processData.tsx`, `championshipEngine.ts`, `RaceCard.tsx`) que no coinciden: la tabla general **da puntos a pilotos DNF o DSQ** si quedan entre los 10 primeros, y la tarjeta de carrera muestra 0. Se unifica con 0 puntos para DNF y DSQ.

**Files:** Create `shared/scoring.js`, `shared/scoring.d.ts`, `shared/scoring.test.js`. Modify `src/utils/raceOrder.ts` (reexporta), `src/utils/processData.tsx`, `src/utils/analytics/championshipEngine.ts`, `src/components/RaceCard.tsx`.

**Interfaces:** Produces
- `getOrderedRaceEntries(result)` (se mueve tal cual desde `raceOrder.ts`)
- `scoreRace(race, result, drivers): Array<{driverId, teamId, position, status, points, hasFastestLap}>` (`position` desde 1; `teamId = result.teamByDriver?.[driverId] ?? driver?.teamId ?? null`)
- `isRaceCompleted(result): boolean` (tiene orden o entradas de carrera)
- `getRemainingRaces(races, results): Race[]`
- `maxDriverPoints(race): number`, `maxTeamPoints(race): number`

- [ ] **Step 1:** Pruebas:

```js
const race = { _id: 'r1', isSprint: false };
const drivers = [{ _id: 'a', teamId: 'T1' }, { _id: 'b', teamId: 'T2' }, { _id: 'c', teamId: 'T1' }];
const result = { raceId: 'r1', race: ['a', 'b', 'c'], fastestLap: 'c', raceEntries: [
  { driverId: 'a', baseTime: '1:30.000', status: 'OK' },
  { driverId: 'b', baseTime: '1:31.000', status: 'OK' },
  { driverId: 'c', baseTime: '', status: 'DNF' },
] };

test('DNF no suma ni por posición ni por vuelta rápida', () => {
  assert.deepEqual(scoreRace(race, result, drivers).map((s) => s.points), [25, 18, 0]);
});
test('solo clasificación sigue pendiente', () => {
  assert.equal(getRemainingRaces([race], [{ raceId: 'r1', qualifying: [{ driverId: 'a' }], race: [] }]).length, 1);
});
test('máximos', () => {
  assert.equal(maxDriverPoints(race), 26);
  assert.equal(maxTeamPoints(race), 44);
});
```

- [ ] **Step 2:** `npm run test:shared` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `shared/scoring.js` y reemplazar las tres copias. `getTitleNeedTheoretical` recibe las carreras restantes (`Race[]`) y suma sus máximos; ajustar la llamada en `PublicPremium.tsx`.
- [ ] **Step 4:** Pruebas PASS; `npm run build` PASS. Commit `refactor: cálculo único de puntos`.

### Task 2: Puntos dobles

**Files:** Modify `shared/scoring.js`, `backend/src/controllers/racesController.js`, `src/services/api.ts`, `src/pages/admin/RacesPage.tsx`, `src/components/RaceCard.tsx`, `championshipEngine.ts`, `src/index.css`, `tailwind.config.ts`.

**Interfaces:** `Race.isDoublePoints?: boolean`. `createRace` y `updateRace` pasan a recibir un objeto `{ circuitId, order, isSprint, isRain, isDoublePoints }`. Tokens Tailwind nuevos: `primary-strong`, `champion`, `sector-best`, `sector-faster`, `sector-slower`.

- [ ] **Step 1:** Pruebas:

```js
test('×2 aplica a posiciones y vuelta rápida', () => {
  const r = { ...result, fastestLap: 'a' };
  assert.deepEqual(scoreRace({ ...race, isDoublePoints: true }, r, drivers).map((s) => s.points), [52, 36, 0]);
});
test('×2 en sprint', () => assert.equal(maxDriverPoints({ isSprint: true, isDoublePoints: true }), 18));
```

- [ ] **Step 2:** FAIL → implementar el multiplicador → PASS.
- [ ] **Step 3:** Interruptor "Puntos dobles" en el diálogo de carrera y distintivo `×2 puntos` en la lista admin, la tarjeta del calendario y la carga de resultados (referencia 02, con la tabla de reparto al desplegar).
- [ ] **Step 4:** En la proyección Premium, promediar cada carrera dividida por su multiplicador y multiplicar al simular las que faltan.
- [ ] **Step 5:** `npm run build`; verificar en el navegador: marcar una carrera con resultados cambia ambas tablas y desmarcarla las devuelve. Commit.

### Task 3: Escudería por carrera, cambio y ficha de piloto

**Files:** Modify `shared/scoring.js`, `backend/src/controllers/resultsController.js`, `backend/src/routes/index.js`, `src/services/api.ts`, `src/pages/admin/{DriversPage,ResultsPage}.tsx`, `src/components/RaceCard.tsx`, `src/App.tsx`. Create `src/pages/public/PublicDriverProfile.tsx`, `backend/test/results.test.js`.

**Interfaces:**
- `RaceResult.teamByDriver?: Record<string, string>`
- `mergeTeamSnapshot(existing, participantIds, drivers): Record<string,string>`: conserva lo guardado y agrega a quien falte con su escudería actual.
- `pointsByTeam(driverId, races, results, drivers): Array<{teamId, rounds: number[], points}>`
- `POST /results/setTeams { code, username, raceId, teamByDriver }`
- Ruta pública `/:code/drivers/:driverId`

- [ ] **Step 1:** Pruebas:

```js
test('el snapshot no cambia al transferir', () => {
  assert.deepEqual(mergeTeamSnapshot({ a: 'T1' }, ['a', 'b'], [{ _id: 'a', teamId: 'T9' }, { _id: 'b', teamId: 'T2' }]), { a: 'T1', b: 'T2' });
});
test('la escudería conserva sus puntos y el piloto suma todo', () => {
  const races = [{ _id: 'r1', order: 1 }, { _id: 'r2', order: 2 }];
  const results = [
    { raceId: 'r1', race: ['a'], teamByDriver: { a: 'T1' } },
    { raceId: 'r2', race: ['a'], teamByDriver: { a: 'T2' } },
  ];
  assert.deepEqual(pointsByTeam('a', races, results, [{ _id: 'a', teamId: 'T2' }]),
    [{ teamId: 'T1', rounds: [1], points: 25 }, { teamId: 'T2', rounds: [2], points: 25 }]);
});
```

Y en `backend/test/results.test.js`: guardar carrera, cambiar `teamId` del piloto, volver a guardar y comprobar que `teamByDriver` no cambió.

- [ ] **Step 2:** FAIL → implementar snapshot en `saveQualifyingResult` y `saveRaceResult` → PASS.
- [ ] **Step 3:** Botón "Cambiar de escudería" en `DriversPage` con el aviso de la referencia 03. Si hay carreras anteriores sin resultado, avisar: "Carga primero las rondas N: si las cargas después, contarán para la escudería nueva".
- [ ] **Step 4:** En `ResultsPage`, panel plegado "Escuderías de esta carrera" para corregir errores (`results/setTeams`).
- [ ] **Step 5:** Ficha pública (referencia 03) enlazada desde la torre de pilotos. La tarjeta de carrera muestra la escudería del snapshot, y en carreras terminadas solo lista a quienes están en él (evita que un inscrito nuevo aparezca en carreras pasadas).
- [ ] **Step 6:** Build y pruebas. Commit.

### Task 4: Temporadas (datos y migración)

**Files:** Create `backend/src/lib/seasons.js`, `backend/scripts/migrate-seasons.js`, `backend/test/seasons.test.js`. Modify todos los controllers de `backend/src/controllers/` y `src/services/api.ts`.

**Interfaces:**
- Colección `seasons`: `{ championshipCode, number, name: 'Temporada N', status: 'active'|'closed', registrationOpen, champion, constructorChampion, finalStandings, closedAt }`
- `teams`, `drivers`, `races`, `results` llevan `seasonId`; `drivers.personId` y `teams.franchiseId` unen la misma persona o escudería entre temporadas. Los circuitos siguen siendo del campeonato.
- `resolveSeason(db, code, seasonId?)` (sin id: la activa, o la última); `assertWritable(season)` lanza 409 "Esta temporada está cerrada".
- Los `list*` aceptan `seasonId` opcional.
- `migrateSeasons(db, { apply }): { championships, stamped, duplicates, invalidNumbers }`

- [ ] **Step 1:** Pruebas: (a) la migración crea la Temporada 1 y sella `seasonId`, `personId` y `teamByDriver`; ejecutarla dos veces no duplica; (b) con dos pilotos `#7` y uno `#0` termina bien y los devuelve en `duplicates` e `invalidNumbers`; (c) escribir en una temporada cerrada responde 409; (d) `resetData` con `results` solo borra los de la temporada activa; (e) un campeonato nuevo nace con su Temporada 1.
- [ ] **Step 2:** FAIL → implementar. `resetData` con `all` sí borra todas las temporadas, y el texto en `SettingsPage` lo dice.
- [ ] **Step 3:** La migración es de prueba por defecto; solo escribe con `--apply`.
- [ ] **Step 4:** `npm --prefix backend test` PASS. Commit.

### Task 5: Cerrar, crear y consultar temporadas

**Files:** Create `backend/src/controllers/seasonsController.js`, `src/pages/admin/SeasonsPage.tsx`, `src/pages/public/PublicChampions.tsx`. Modify `routes/index.js`, `AdminLayout.tsx` (barra móvil a 7 columnas), `PublicLayout.tsx` (selector de temporada, `?season=`), `App.tsx`.

**Interfaces:**
- `buildStandings(teams, drivers, races, results)` en `shared/scoring.js` → `{ drivers: [{driverId, personId, name, number, teamName, points, wins}], constructors: [{teamId, name, driverNames, points, wins}] }`, desempate por victorias, segundos, terceros, etc. `teamName` y `driverNames` se congelan al cerrar (los usa "Campeones").
- `POST /seasons/{list,close,reopen,create}`; `close { code, username, championDriverId? }`; `create { code, username, teamIds, driverIds, championUsesNumberOne }`

- [ ] **Step 1:** Pruebas: desempate (mismos puntos y victorias, gana quien tiene más segundos); cerrar sin ninguna carrera terminada → 409; cerrar guarda campeón y `finalStandings`; empate total exige `championDriverId`; crear copia solo lo elegido, conserva `personId` y da el `1` al campeón si se pidió; no se puede crear con una temporada activa; reabrir solo si no hay una posterior; crear con un piloto cuya escudería no continúa → 400.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** UI según las referencias `05`: lista (el botón "Nueva temporada" solo se activa sin temporada en curso), diálogo de cierre con campeones (más el aviso de carreras pendientes), creación con casillas y "Usar el número 1", y vista "Campeones" con placa dorada y "Dorsal anterior #N". Al desmarcar una escudería se desmarcan sus pilotos.
- [ ] **Step 4:** Verificar en el navegador: cerrar T1, crear T2, ver T1 intacta desde el selector. Commit.

### Task 6: Dorsal, color y reglas de número

**Files:** Create `shared/registration.js` (+ `.d.ts`, `.test.js`), `src/components/NumberPlate.tsx`. Modify `driversController.js`, `DriversPage.tsx`, `api.ts`.

**Interfaces:**
- `checkNumber(number, { taken: [{number,name}], championName: string|null, seasonName: string, allowOne: boolean }): { ok: true } | { ok: false, message }`
- `plateTextColor(hex): '#FFFFFF' | '#121212'`
- `Driver.color?: string` (`#RRGGBB`); campos `activeNumber` y `activeNameKey` (solo si no es `Expiloto`) con índices únicos parciales por `seasonId`.

- [ ] **Step 1:** Pruebas:

```js
const ctx = { taken: [{ number: 7, name: 'J. Rojas' }], championName: null, seasonName: 'Temporada 1', allowOne: false };
test('ocupado', () => assert.equal(checkNumber(7, ctx).message, 'El número 7 ya lo usa J. Rojas. Elige otro.'));
test('el 1 sin campeón', () => assert.equal(checkNumber(1, ctx).message, 'El 1 está reservado para el campeón. Se asigna al cerrar la Temporada 1.'));
test('el 1 con campeón', () => assert.equal(checkNumber(1, { ...ctx, championName: 'J. Rojas' }).message, 'El 1 está reservado para J. Rojas, el campeón.'));
test('rango', () => assert.equal(checkNumber(100, ctx).message, 'Elige un número del 2 al 99.'));
test('contraste de placa', () => assert.equal(plateTextColor('#FACC15'), '#121212'));
```

- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** El backend valida solo cuando el número se crea o cambia (los actuales fuera de rango no bloquean otras ediciones). Selector de color en `DriversPage`; `NumberPlate` en listas y ficha.
- [ ] **Step 4:** Pruebas y build. Commit.

### Task 7: Inscripción (API y enlace en el admin)

**Files:** Create `backend/src/controllers/registrationController.js`, `backend/test/registration.test.js`. Modify `routes/index.js`, `api.ts` (`ApiResponse` incluye `field`), `AdminDashboard.tsx`, `DriversPage.tsx`.

**Interfaces:**
- `POST /registration/info { code }` → `{ championshipName, seasonName, open, teams: [{id,name,color,titulares}], taken: [{number,name}], championName }`
- `POST /registration/submit { code, name, teamId, number, color }` → `{ success, estado }`; error `{ error, field: 'name'|'team'|'number'|'color' }`
- `POST /seasons/setRegistration { code, username, open }`

- [ ] **Step 1:** Pruebas: registro cerrado → 403; número ocupado → 409 con `field: 'number'`; **dos envíos simultáneos del mismo número** (`Promise.all`) → exactamente un 200 y un 409; nombre repetido sin importar mayúsculas → 409; el 1 → 409; tercer piloto de una escudería → `estado: 'Reserva'`; escudería de otro campeonato → 400; nombre vacío o de más de 40 caracteres → 400.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** En el Dashboard, junto al enlace público, tarjeta "Enlace de inscripción": `{origen}/{CODIGO}/inscripcion`, copiar, abrir e interruptor "Registro abierto" (cerrado por defecto). La tarjeta es un componente (`src/components/RegistrationLinkCard.tsx`) que se usa en el Dashboard y en Temporadas (`05-temporadas-lista`). El mismo botón de copiar en `DriversPage`.
- [ ] **Step 4:** Commit.

### Task 8: Inscripción por pasos

**Files:** Create `src/pages/public/RegistrationPage.tsx`. Modify `App.tsx` (ruta `/:code/inscripcion`, fuera de `PublicLayout`), `shared/registration.js`.

**Interfaces:** `STEPS = ['name','team','number','color']`; `validateStep(step, form, info): string | null`.

- [ ] **Step 1:** Pruebas de `validateStep`: nombre vacío no avanza; sin escudería no avanza; número ocupado devuelve el mensaje de `checkNumber`; color inválido no avanza.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Vista móvil (referencia 04): placa fija arriba en los 4 pasos, "Paso N de 4", `Atrás` / `Siguiente` / `Registrarme`. Al volver atrás se conserva lo escrito. Si el envío falla, saltar al paso del `field` con su mensaje. Pantalla de éxito según `04-registro-exito` (muestra "Titular" o "Reserva") y otra de "Las inscripciones están cerradas".
- [ ] **Step 4:** Verificar a 375px de ancho: la placa no se va al desplazar la cuadrícula y los botones quedan visibles. Commit.

### Task 9: Sectores: cálculo y carga

**Files:** Create `shared/sectors.js` (+ `.d.ts`, `.test.js`). Modify `resultsController.js`, `api.ts`, `ResultsPage.tsx`.

**Interfaces:**
- `QualifyingEntry.s1?, s2?, s3?: string` (`28.412`)
- `parseSector(text): number | null` (milisegundos), `lapFromSectors(s1,s2,s3): string | null`, `sessionBests(entries): {s1,s2,s3,idealLap}` (ignora DSQ), `compareSectors(a,b): Array<{sector, deltaMs, faster: 'a'|'b'|'tie', cumulativeMs}>` (`cumulativeMs` positivo: va delante `a`)

- [ ] **Step 1:** Pruebas:

```js
const A = { s1: '28.412', s2: '33.087', s3: '26.954' };
const B = { s1: '28.530', s2: '32.981', s3: '27.102' };
const C = { s1: '28.377', s2: '33.145', s3: '27.020' };
test('suma', () => assert.equal(lapFromSectors(A.s1, A.s2, A.s3), '1:28.453'));
test('vuelta ideal', () => assert.equal(sessionBests([A, B, C]).idealLap, '1:28.312'));
test('comparación', () => assert.deepEqual(compareSectors(A, B).map((c) => [c.faster, c.deltaMs]), [['a', 118], ['b', 106], ['a', 148]]));
test('acumulado', () => assert.deepEqual(compareSectors(A, B).map((c) => c.cumulativeMs), [118, 12, 160]));
test('formato', () => assert.equal(parseSector('33:087'), null));
```

- [ ] **Step 2:** FAIL → implementar con enteros en milisegundos → PASS.
- [ ] **Step 3:** Tabla según `06-carga-sectores`: dorsal, piloto, S1, S2, S3, vuelta, penalización siempre visible y estado como lista (`OK` / `DSQ`, reemplaza el botón `OK/PEN/DSQ`); mejor sector con borde y texto morado; error bajo el campo ("Escribe el sector como 33.087"); vuelta ideal y "Guardar sectores" al pie. En celular cada piloto se apila. Campos con autoformato; con los tres, el tiempo de vuelta se calcula y se bloquea. Con uno o dos: "Completa los tres sectores". Sin sectores, se sigue pudiendo escribir el tiempo como hoy. El backend recalcula el tiempo. Quitar el `qualifying.splice` que muta el estado en `handleSaveQualifying`.
- [ ] **Step 4:** Build y pruebas. Commit.

### Task 10: Comparativo de sectores

**Files:** Create `src/pages/public/PublicSectors.tsx`. Modify `App.tsx`, `RaceCard.tsx`.

- [ ] **Step 1:** Ruta `/:code/sectores?race=&a=&b=`, enlazada desde cada carrera con sectores ("Comparar sectores"); no se agrega a la navegación principal.
- [ ] **Step 2:** Cara a cara, tres bloques verde/amarillo con la diferencia escrita, barra acumulada y torre de todos con morado y vuelta ideal (referencias `07`, sin el degradado de fondo). Empate: ambos sin color. Sin sectores: "Aún no hay sectores cargados para este Gran Premio."
- [ ] **Step 3:** Verificar con los tiempos de A, B y C en escritorio y 375px. Commit.

### Task 11: Inicio y torre de tiempos

**Files:** Create `src/components/TimingTower.tsx`. Modify `PublicHome.tsx`, `DriverStandingsTable.tsx`, `ConstructorStandingsTable.tsx`, `PublicDrivers.tsx`, `PublicConstructors.tsx`, `PublicCalendar.tsx`. Delete `StatsCard.tsx` si queda sin uso.

- [ ] **Step 1:** Referencias 01: franja de resumen en una fila, dos torres, líder en dorado, próxima carrera con `×2`.
- [ ] **Step 2:** Quitar las franjas rojas de portada y la animación por fila. Conservar los marcadores de corona y espadas y el detalle desplegable de constructores.
- [ ] **Step 3:** Comparar contra las capturas en escritorio y 375px; revisar que el tour del admin siga encontrando sus `data-tour`. Commit.

### Task 12: Publicar (requiere aprobación)

- [ ] **Step 1:** `npm run test:shared`, `npm --prefix backend test`, `npm run build`.
- [ ] **Step 2:** Respaldo de la base de producción (`mongodump`) y confirmar que se puede restaurar.
- [ ] **Step 3:** `node backend/scripts/migrate-seasons.js` (modo prueba) contra producción; David revisa duplicados y números inválidos.
- [ ] **Step 4:** Con su aprobación: `--apply`, merge y despliegue en Render, seguido de revisar las tablas del campeonato real.

## Fuera de este plan (recomendado después)

Autenticación real del admin, sacar `.env` del repositorio, rotar las claves y quitar `VITE_SUPER_ADMIN_KEY` del frontend. Con el enlace de inscripción circulando, conviene hacerlo pronto.
