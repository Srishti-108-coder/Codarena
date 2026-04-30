const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const { search, difficulty, tag, page = 1, limit = 100 } = req.query;

  let problems = [...db._raw.problems];

  if (search) {
    const q = search.toLowerCase();
    problems = problems.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q)
    );
  }

  if (difficulty) {
    problems = problems.filter(p => p.difficulty === difficulty);
  }

  if (tag) {
    problems = problems.filter(p => p.tags && p.tags.toLowerCase().includes(tag.toLowerCase()));
  }

  const total = problems.length;
  problems = problems
    .slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit))
    .map(p => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      difficulty: p.difficulty,
      tags: p.tags,
      created_at: p.created_at
    }));

  // Frontend expects array for /problems, object with .problems for paginated views
  res.json({ problems, total, page: parseInt(page), limit: parseInt(limit) });
});

router.get('/tags', (req, res) => {
  const allTags = new Set();
  db._raw.problems.forEach(p => {
    if (p.tags) {
      p.tags.split(',').forEach(t => allTags.add(t.trim()));
    }
  });
  res.json([...allTags].sort());
});

router.get('/:slug', (req, res) => {
  console.log(`🔍 GET /problems/${req.params.slug}`);
  const problem = db._raw.problems.find(p => p.slug === req.params.slug);

  if (!problem) {
    console.error(`❌ Problem not found: slug="${req.params.slug}"`);
    return res.status(404).json({ error: `Problem "${req.params.slug}" not found` });
  }

  console.log(`✅ Found problem: ${problem.title} (ID:${problem.id})`);

  res.json({
    id: problem.id,
    title: problem.title,
    slug: problem.slug,
    description: problem.description,
    difficulty: problem.difficulty,
    tags: problem.tags,
    // Safe JSON parsing with fallback & logging
    examples: (() => {
      try { return JSON.parse(problem.examples || '[]'); } 
      catch(e) { 
        console.error(`❌ examples parse fail ${problem.slug}:`, typeof problem.examples, problem.examples);
        return []; 
      }
    })(),
    constraints: problem.constraints || '',
    time_limit_ms: problem.time_limit_ms || 1000,
    memory_limit_mb: problem.memory_limit_mb || 256,
    sample_tests: (() => {
      try { return JSON.parse(problem.sample_tests || '[]'); }
      catch(e) {
        console.error(`❌ sample_tests parse fail ${problem.slug}:`, typeof problem.sample_tests, problem.sample_tests);
        return [];
      }
    })(),
    hidden_tests: (() => {
      try { return JSON.parse(problem.hidden_tests || '[]'); }
      catch(e) {
        console.error(`❌ hidden_tests parse fail ${problem.slug}:`, typeof problem.hidden_tests, problem.hidden_tests);
        return [];
      }
    })()
  });

});

router.get('/:slug/submissions', (req, res) => {
  const problem = db._raw.problems.find(p => p.slug === req.params.slug);
  if (!problem) {
    return res.status(404).json({ error: 'Problem not found' });
  }

  const submissions = db._raw.submissions
    .filter(s => s.problem_id === problem.id && s.status === 'Accepted')
    .sort((a, b) => a.runtime_ms - b.runtime_ms)
    .slice(0, 10)
    .map(s => {
      const user = db._raw.users.find(u => u.id === s.user_id);
      return {
        username: user ? user.username : 'Unknown',
        language: s.language,
        runtime_ms: s.runtime_ms,
        created_at: s.created_at
      };
    });

  res.json(submissions);
});

module.exports = router;
