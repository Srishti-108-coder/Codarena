const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'codearena-secret-key-change-in-production';

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = db._raw.users.find(u => u.username === username || u.email === email);
  if (existing) {
    return res.status(409).json({ error: 'Username or email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id = (db._meta.lastId.users || 0) + 1;
  db._meta.lastId.users = id;

  const user = {
    id,
    username,
    email,
    password_hash: passwordHash,
    avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
    rating: 1500,
    problems_solved: 0,
    created_at: new Date().toISOString()
  };

  db._raw.users.push(user);
  db._save(db._raw);

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

  res.status(201).json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar_url: user.avatar_url,
      rating: user.rating,
      problems_solved: user.problems_solved
    }
  });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db._raw.users.find(u => u.username === username || u.email === username);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar_url: user.avatar_url,
      rating: user.rating,
      problems_solved: user.problems_solved
    }
  });
});

router.get('/me', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db._raw.users.find(u => u.id === decoded.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      avatar_url: user.avatar_url,
      rating: user.rating,
      problems_solved: user.problems_solved
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      res.status(403).json({ error: 'TOKEN_EXPIRED', message: 'Your session has expired. Please sign in again.' });
    } else {
      res.status(401).json({ error: 'TOKEN_INVALID', message: 'Invalid token. Please sign in again.' });
    }
  }
});

module.exports = router;
