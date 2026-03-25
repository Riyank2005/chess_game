import express from 'express';
import { protect, admin } from '../middleware/authMiddleware.js';
import {
    listBackups,
    createBackup,
    restoreBackup,
    downloadBackup,
    deleteBackup
} from '../controllers/backupController.js';

const router = express.Router();

router.get('/list', protect, admin, listBackups);
router.post('/create', protect, admin, createBackup);
router.post('/restore', protect, admin, restoreBackup);
router.get('/download/:id', protect, admin, downloadBackup);
router.delete('/:id', protect, admin, deleteBackup);

export default router;
