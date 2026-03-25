import express from 'express';
import { registerUser, loginUser, verifyEmail, resendOtp, adminLogin, getMe } from '../controllers/authController.js';
import { loginAdmin, setupAdmin } from '../controllers/adminAuthController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/verify', verifyEmail);
router.post('/resend-otp', resendOtp);
router.get('/me', protect, getMe);

// Admin Login with OTP
router.post('/admin-login', adminLogin);

// Admin Domain Routes
router.post('/admin/login', loginAdmin);
router.post('/admin/setup', setupAdmin);

export default router;
