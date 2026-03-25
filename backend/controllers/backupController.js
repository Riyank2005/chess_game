import Backup from '../models/Backup.js';
import User from '../models/Player.js';
import Game from '../models/Game.js';
import SystemSetting from '../models/SystemSetting.js';
import fs from 'fs';
import path from 'path';

// @desc    Get all backups
// @route   GET /api/backup/list
// @access  Admin
export const listBackups = async (req, res) => {
    try {
        const backups = await Backup.find().sort({ createdAt: -1 });
        res.json({ backups });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Create a new backup
// @route   POST /api/backup/create
// @access  Admin
export const createBackup = async (req, res) => {
    const { options } = req.body;
    const backupDir = path.join(process.cwd(), 'backups');

    if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir);
    }

    try {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `backup-${timestamp}.json`;
        const filePath = path.join(backupDir, filename);

        const backupData = {
            timestamp,
            options,
            data: {}
        };

        if (options.users) backupData.data.users = await User.find();
        if (options.games) backupData.data.games = await Game.find();
        if (options.settings) backupData.data.settings = await SystemSetting.find();

        fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2));

        const backup = await Backup.create({
            filename,
            path: filePath,
            size: fs.statSync(filePath).size,
            includes: Object.keys(options).filter(opt => options[opt]),
            createdBy: req.user?._id
        });

        res.status(201).json(backup);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Restore from backup
// @route   POST /api/backup/restore
// @access  Admin
export const restoreBackup = async (req, res) => {
    const { backupId } = req.body;

    try {
        const backup = await Backup.findById(backupId);
        if (!backup) return res.status(404).json({ message: 'Backup not found' });

        const backupData = JSON.parse(fs.readFileSync(backup.path, 'utf8'));

        if (backupData.data.users) {
             await User.deleteMany({});
             await User.insertMany(backupData.data.users);
        }

        if (backupData.data.games) {
            await Game.deleteMany({});
            await Game.insertMany(backupData.data.games);
        }

        if (backupData.data.settings) {
            await SystemSetting.deleteMany({});
            await SystemSetting.insertMany(backupData.data.settings);
        }

        res.json({ message: 'Restore successful' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Download backup
// @route   GET /api/backup/download/:id
// @access  Admin
export const downloadBackup = async (req, res) => {
    try {
        const backup = await Backup.findById(req.params.id);
        if (!backup) return res.status(404).json({ message: 'Backup not found' });

        res.download(backup.path);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete backup
// @route   DELETE /api/backup/:id
// @access  Admin
export const deleteBackup = async (req, res) => {
    try {
        const backup = await Backup.findById(req.params.id);
        if (!backup) return res.status(404).json({ message: 'Backup not found' });

        if (fs.existsSync(backup.path)) {
            fs.unlinkSync(backup.path);
        }

        await backup.deleteOne();
        res.json({ message: 'Backup deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
