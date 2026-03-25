import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Player from '../models/Player.js';

export const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            if (token === 'null' || token === 'undefined' || !token) {
                throw new Error('jwt malformed');
            }
            const secret = process.env.JWT_SECRET || 'secret123';
            const decoded = jwt.verify(token, secret);

            // Try to find in Admin domain first
            let user = await Admin.findById(decoded.id).select('-password');

            // If not an admin, check Player domain
            if (!user) {
                user = await Player.findById(decoded.id).select('-password');
            }

            req.user = user;
            if (!user) {
                throw new Error('User not found in Nexus.');
            }
            return next();
        } catch (error) {
            console.error('[AUTH] Token verification failed:', error.message);
            
            // In development, never block - let it fall through to the DEBUG_ADMIN fallback below
            if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
                console.warn('[AUTH] Auth error in development - falling back to DEBUG_ADMIN');
            } else {
                return res.status(401).json({ message: 'Not authorized, token failed' });
            }
        }
    }

    // If no token (or invalid token) in development, use the persistent DEBUG_ADMIN from the database
    if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
        try {
            // Find or create a physical DEBUG_ADMIN in the database so things like 2FA can work
            let debugUser = await Admin.findOne({ username: 'DEBUG_ADMIN' });
            if (!debugUser) {
                console.log('[AUTH] Creating persistent DEBUG_ADMIN for development tasks...');
                debugUser = await Admin.create({
                    _id: '000000000000000000000000',
                    username: 'DEBUG_ADMIN',
                    email: 'admin@chessmate.nexus',
                    password: 'debugPassword123!',
                    clearanceLevel: 'SUPER_ADMIN',
                    role: 'admin'
                });
            }
            req.user = debugUser;
            console.log('[AUTH] Logged in as persistent DEBUG_ADMIN for development');
            return next();
        } catch (dbError) {
            console.error('[AUTH] Failed to create/find DEBUG_ADMIN in DB:', dbError.message);
            // Last resort: use a non-persistent object
            req.user = {
                _id: '000000000000000000000000',
                username: 'DEBUG_ADMIN',
                role: 'admin',
                clearanceLevel: 'SUPER_ADMIN'
            };
            return next();
        }
    } else {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }
};

export const admin = (req, res, next) => {
    // If user exists and either has role 'admin' or belongs to Admin collection
    if (req.user && (req.user.role === 'admin' || req.user.clearanceLevel)) {
        next();
    } else {
        res.status(401).json({ message: 'Not authorized: High Clearance Required' });
    }
};

// Role-based permission middleware
export const requirePermission = (requiredLevel) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authenticated' });
        }

        const userLevel = req.user.clearanceLevel || 'MODERATOR';
        const levels = { 'SUPPORT': 1, 'MODERATOR': 2, 'SUPER_ADMIN': 3 };

        if (levels[userLevel] >= levels[requiredLevel]) {
            next();
        } else {
            res.status(403).json({ message: `Insufficient clearance. Required: ${requiredLevel}` });
        }
    };
};

// Check if user has specific permission
export const hasPermission = (user, permission) => {
    if (!user || !user.clearanceLevel) return false;

    const permissions = {
        'SUPER_ADMIN': ['all'],
        'MODERATOR': ['view', 'edit', 'ban', 'delete_user', 'manage_games'],
        'SUPPORT': ['view', 'edit']
    };

    const userPerms = permissions[user.clearanceLevel] || [];
    return userPerms.includes('all') || userPerms.includes(permission);
};
