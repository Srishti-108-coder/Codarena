const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.get('/:problemId?', (req, res) => {
  const { problemId } = req.params;
  const { page = 1, limit = 20 } = req.query;

  let discussions = [...db._raw.discussions];

  if (problemId) {
    discussions = discussions.filter(d => d.problem_id === parseInt(problemId));
  }

  discussions = discussions
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit))
    .map(d => {
      const user = db._raw.users.find(u => u.id === d.user_id);
      const problem = d.problem_id ? db._raw.problems.find(p => p.id === d.problem_id) : null;
      return {
        ...d,
        username: user ? user.username : 'Unknown',
        avatar_url: user ? user.avatar_url : '',
        problem_title: problem ? problem.title : null,
        problem_slug: problem ? problem.slug : null
      };
    });

  res.json(discussions);
});

router.post('/', authenticateToken, (req, res) => {
  const { problem_id, title, content } = req.body;

  if (!content) {
    return res.status(400).json({ error: 'Content is required' });
  }

  const id = (db._meta.lastId.discussions || 0) + 1;
  db._meta.lastId.discussions = id;

  const discussion = {
    id,
    problem_id: problem_id || null,
    user_id: req.user.id,
    title: title || null,
    content,
    created_at: new Date().toISOString()
  };

  db._raw.discussions.push(discussion);
  db._save(db._raw);

  const user = db._raw.users.find(u => u.id === req.user.id);
  res.json({
    ...discussion,
    username: user ? user.username : 'Unknown',
    avatar_url: user ? user.avatar_url : ''
  });
});

module.exports = router;

