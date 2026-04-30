const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'codearena-secret-key-change-in-production';

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db._raw.users.find(u => u.id === decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'TOKEN_USER_NOT_FOUND', message: 'User account not found. Please sign in again.' });
    }
    req.user = { id: user.id, username: user.username };
    next();
  } catch (err) {
    // Distinguish between different error types
    if (err.name === 'TokenExpiredError') {
      return res.status(403).json({ error: 'TOKEN_EXPIRED', message: 'Your session has expired. Please sign in again.' });
    }
    return res.status(403).json({ error: 'TOKEN_INVALID', message: 'Invalid token. Please sign in again.' });
  }
}

module.exports = { authenticateToken };
