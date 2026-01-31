const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');

// Generate Access Token
const generateAccessToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRE // e.g., '15m'
        }
    );
};

// Generate Refresh Token
const generateRefreshToken = async (user, ipAddress) => {
    const token = crypto.randomBytes(40).toString('hex');
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const refreshToken = new RefreshToken({
        user: user._id,
        token,
        expires,
        createdByIp: ipAddress
    });

    await refreshToken.save();
    return refreshToken;
};

module.exports = {
    generateAccessToken,
    generateRefreshToken
};
