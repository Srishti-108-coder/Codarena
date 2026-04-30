const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const { page = 1, limit = 50 } = req.query;

  const users = [...db._raw.users]
    .sort((a, b) => b.rating - a.rating)
    .slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit))
    .map((u, index) => ({
      ...u,
      rank: (parseInt(page) - 1) * parseInt(limit) + index + 1
    }));

  const total = db._raw.users.length;

  res.json({ users, total, page: parseInt(page), limit: parseInt(limit) });
});

module.exports = router;

