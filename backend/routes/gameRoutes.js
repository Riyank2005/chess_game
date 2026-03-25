import express from 'express';
import { getGames, createGame, updateGameStatus, deleteGame, forceGameEnd, analyzeGameMove, bulkGameOperations, getGameById } from '../controllers/gameController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
    .get(protect, getGames)
    .post(protect, admin, createGame);

router.route('/bulk')
    .post(protect, admin, bulkGameOperations);

// Note: Express v5 removed inline regex in route params — validation handled in controllers
router.route('/:id')
    .get(protect, getGameById)
    .patch(protect, admin, updateGameStatus)
    .delete(protect, admin, deleteGame);

router.route('/:id/end')
    .post(protect, admin, forceGameEnd);

router.route('/:id/analyze')
    .post(protect, admin, analyzeGameMove);

export default router;
