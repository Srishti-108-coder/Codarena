const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  const notes = db._raw.notes
    .filter(n => n.user_id === req.user.id)
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .map(n => {
      const problem = n.problem_id ? db._raw.problems.find(p => p.id === n.problem_id) : null;
      return {
        ...n,
        problem_title: problem ? problem.title : null,
        problem_slug: problem ? problem.slug : null
      };
    });

  res.json(notes);
});

router.get('/problem/:problemId', authenticateToken, (req, res) => {
  const note = db._raw.notes.find(n => n.user_id === req.user.id && n.problem_id === parseInt(req.params.problemId));
  
  if (note) {
    const problem = db._raw.problems.find(p => p.id === note.problem_id);
    res.json({
      ...note,
      problem_title: problem ? problem.title : null
    });
  } else {
    res.json(null);
  }
});

router.post('/', authenticateToken, (req, res) => {
  const { problem_id, content } = req.body;

  if (!content) {
    return res.status(400).json({ error: 'Content is required' });
  }

  const existing = problem_id
    ? db._raw.notes.find(n => n.user_id === req.user.id && n.problem_id === problem_id)
    : null;

  if (existing) {
    existing.content = content;
    existing.updated_at = new Date().toISOString();
    db._save(db._raw);
    return res.json(existing);
  }

  const id = (db._meta.lastId.notes || 0) + 1;
  db._meta.lastId.notes = id;

  const note = {
    id,
    user_id: req.user.id,
    problem_id: problem_id || null,
    content,
    updated_at: new Date().toISOString()
  };

  db._raw.notes.push(note);
  db._save(db._raw);

  res.json(note);
});

router.delete('/:id', authenticateToken, (req, res) => {
  const idx = db._raw.notes.findIndex(n => n.id === parseInt(req.params.id) && n.user_id === req.user.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Note not found' });
  }

  db._raw.notes.splice(idx, 1);
  db._save(db._raw);
  res.json({ success: true });
});

module.exports = router;

