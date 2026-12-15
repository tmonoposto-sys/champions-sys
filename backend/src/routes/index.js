import express from 'express';
import * as championshipsController from '../controllers/championshipsController.js';
import * as teamsController from '../controllers/teamsController.js';
import * as driversController from '../controllers/driversController.js';
import * as racesController from '../controllers/racesController.js';
import * as resultsController from '../controllers/resultsController.js';
import * as circuitsController from '../controllers/circuitsController.js';
import * as seasonsController from '../controllers/seasonsController.js';
import * as registrationController from '../controllers/registrationController.js';

const router = express.Router();

// Championships routes
router.post('/championships/login', championshipsController.loginChampionship);
router.post('/championships/get', championshipsController.getChampionship);
router.post('/championships/create', championshipsController.createChampionship);
router.post('/championships/updateUsername', championshipsController.updateUsername);
router.post('/championships/resetData', championshipsController.resetData);

// Teams routes
router.post('/teams/list', teamsController.listTeams);
router.post('/teams/create', teamsController.createTeam);
router.post('/teams/update', teamsController.updateTeam);
router.post('/teams/delete', teamsController.deleteTeam);

// Drivers routes
router.post('/drivers/list', driversController.listDrivers);
router.post('/drivers/create', driversController.createDriver);
router.post('/drivers/update', driversController.updateDriver);
router.post('/drivers/delete', driversController.deleteDriver);

// Races routes
router.post('/races/list', racesController.listRaces);
router.post('/races/create', racesController.createRace);
router.post('/races/update', racesController.updateRace);
router.post('/races/delete', racesController.deleteRace);

// Results routes
router.post('/results/list', resultsController.listResults);
router.post('/results/get', resultsController.getRaceResult);
router.post('/results/saveQualifying', resultsController.saveQualifyingResult);
router.post('/results/saveRace', resultsController.saveRaceResult);
router.post('/results/setTeams', resultsController.setResultTeams);

// Registration (público)
router.post('/registration/info', registrationController.registrationInfo);
router.post('/registration/submit', registrationController.submitRegistration);

// Seasons routes
router.post('/seasons/list', seasonsController.listSeasons);
router.post('/seasons/close', seasonsController.closeSeason);
router.post('/seasons/reopen', seasonsController.reopenSeason);
router.post('/seasons/create', seasonsController.createSeason);
router.post('/seasons/setRegistration', seasonsController.setRegistration);
router.post('/seasons/setFixedSetup', seasonsController.setFixedSetup);

// Circuits routes
router.post('/circuits/list', circuitsController.listCircuits);
router.post('/circuits/create', circuitsController.createCircuit);
router.post('/circuits/update', circuitsController.updateCircuit);
router.post('/circuits/delete', circuitsController.deleteCircuit);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'API funcionando correctamente' });
});

export default router;
