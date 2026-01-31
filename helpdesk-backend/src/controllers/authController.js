const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { generateAccessToken, generateRefreshToken } = require('../utils/tokenUtils');

// Helper to set cookie
const setTokenCookie = (res, refreshToken) => {
    const cookieOptions = {
        httpOnly: true,
        expires: refreshToken.expires,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict', // Protect against CSRF
        path: '/'
    };
    res.cookie('refreshToken', refreshToken.token, cookieOptions);
};

// @desc    Register user
// @route   POST /api/v1/auth/register
// @access  Public
exports.register = async (req, res) => {
    try {
        const { firstName, lastName, email, password, role } = req.body;

        // Check if user exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ success: false, message: 'User already exists' });
        }

        // Create user
        // Note: In a real app, you might want to force role to be Customer by default or require admin privileges to create other roles
        const user = await User.create({
            firstName,
            lastName,
            email,
            passwordHash: password,
            role: role || 'Customer'
        });

        const accessToken = generateAccessToken(user);
        const refreshToken = await generateRefreshToken(user, req.ip);
        setTokenCookie(res, refreshToken);

        res.status(201).json({
            success: true,
            token: accessToken,
            data: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Please provide an email and password' });
        }

        // Check for user
        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Check password
        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Update last login
        user.lastLogin = Date.now();
        await user.save({ validateBeforeSave: false });

        // Generate tokens
        const accessToken = generateAccessToken(user);
        const refreshToken = await generateRefreshToken(user, req.ip);
        setTokenCookie(res, refreshToken);

        res.status(200).json({
            success: true,
            token: accessToken,
            data: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Refresh Token
// @route   POST /api/v1/auth/refresh-token
// @access  Public (Cookie)
exports.refreshToken = async (req, res) => {
    const token = req.cookies.refreshToken;

    if (!token) {
        return res.status(401).json({ success: false, message: 'Token not found' });
    }

    try {
        const refreshToken = await RefreshToken.findOne({ token }).populate('user');

        if (!refreshToken || !refreshToken.isActive) {
            return res.status(401).json({ success: false, message: 'Invalid Token' });
        }

        const { user } = refreshToken;

        // Revoke old token and replace with new one (Rotation)
        // In strict rotation, we might revoke the old one and issue a new one.
        // Here we will mark the old one as revoked by the new token.
        const newRefreshToken = await generateRefreshToken(user, req.ip);

        refreshToken.revoked = Date.now();
        refreshToken.revokedByIp = req.ip;
        refreshToken.replacedByToken = newRefreshToken.token;
        await refreshToken.save();

        setTokenCookie(res, newRefreshToken);
        const accessToken = generateAccessToken(user);

        res.status(200).json({
            success: true,
            token: accessToken,
            data: {
                id: user._id,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Logout user
// @route   POST /api/v1/auth/logout
// @access  Protected
exports.logout = async (req, res) => {
    try {
        const token = req.cookies.refreshToken;
        if (token) {
            const refreshToken = await RefreshToken.findOne({ token });
            if (refreshToken) {
                refreshToken.revoked = Date.now();
                refreshToken.revokedByIp = req.ip;
                await refreshToken.save();
            }
        }

        res.clearCookie('refreshToken');
        res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get current user
// @route   GET /api/v1/auth/me
// @access  Protected
exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
