const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/auth', require('./routes/auth'));
app.use('/problems', require('./routes/problems'));
app.use('/submissions', require('./routes/submissions'));
app.use('/leaderboard', require('./routes/leaderboard'));
app.use('/community', require('./routes/community'));
app.use('/notes', require('./routes/notes'));
app.use('/ai', require('./routes/ai'));
app.use('/contests', require('./routes/contests'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Catch-all for SPA routes (serve index.html)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`🚀 CodeArena server running on http://localhost:${PORT}`);
});

