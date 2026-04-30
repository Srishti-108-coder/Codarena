const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/* ============================================================
   Helpers
   ============================================================ */

function getNow() {
  return new Date().toISOString();
}

function computeContestStatus(contest) {
  const now = new Date();
  const start = new Date(contest.start_time);
  const end = new Date(contest.end_time);
  if (now < start) return 'upcoming';
  if (now >= start && now <= end) return 'ongoing';
  return 'past';
}

function minutesSince(dateStr) {
  return Math.floor((new Date() - new Date(dateStr)) / 60000);
}

function buildLeaderboard(contestId) {
  const participants = db._raw.contest_participants.filter(p => p.contest_id === contestId);
  const allSubs = db._raw.contest_submissions.filter(s => s.contest_id === contestId);
  const users = db._raw.users;

  const rows = participants.map(part => {
    const user = users.find(u => u.id === part.user_id);
    const subs = allSubs.filter(s => s.user_id === part.user_id);

    // Per-problem stats: best status, solve time, wrong attempts
    const problemStats = {};
    const problemIds = JSON.parse(db._raw.contests.find(c => c.id === contestId).problem_ids);

    problemIds.forEach(pid => {
      problemStats[pid] = { solved: false, solveTime: 0, wrong: 0 };
    });

    subs.forEach(s => {
      if (!problemStats[s.problem_id]) return;
      if (problemStats[s.problem_id].solved) return; // ignore after first solve

      if (s.status === 'Accepted') {
        problemStats[s.problem_id].solved = true;
        problemStats[s.problem_id].solveTime = s.submission_time_minutes;
      } else {
        problemStats[s.problem_id].wrong += 1;
      }
    });

    let solved = 0;
    let penalty = 0;
    Object.values(problemStats).forEach(st => {
      if (st.solved) {
        solved += 1;
        penalty += st.solveTime + st.wrong * 20;
      }
    });

    return {
      user_id: part.user_id,
      username: user ? user.username : 'Unknown',
      avatar_url: user ? user.avatar_url : '',
      solved,
      penalty,
      problem_stats: problemIds.map(pid => {
        const st = problemStats[pid];
        return {
          problem_id: pid,
          solved: st.solved,
          attempts: st.wrong + (st.solved ? 1 : 0),
          solve_time: st.solved ? st.solveTime : null
        };
      })
    };
  });

  // Sort: more solved first, then lower penalty
  rows.sort((a, b) => {
    if (b.solved !== a.solved) return b.solved - a.solved;
    return a.penalty - b.penalty;
  });

  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

/* ============================================================
   GET  /contests
   ============================================================ */

router.get('/', (req, res) => {
  const { status } = req.query;
  let contests = [...db._raw.contests];

  contests.forEach(c => {
    c.status = computeContestStatus(c);
  });

  if (status) {
    contests = contests.filter(c => c.status === status);
  }

  // Attach participant count
  contests = contests.map(c => {
    const participants = db._raw.contest_participants.filter(p => p.contest_id === c.id).length;
    return { ...c, participant_count: participants };
  });

  contests.sort((a, b) => new Date(b.start_time) - new Date(a.start_time));

  res.json(contests);
});

/* ============================================================
   GET  /contests/:id
   ============================================================ */

router.get('/:id', (req, res) => {
  console.log(`🔍 GET /contests/${req.params.id}`);
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) {
    console.error(`❌ Contest not found: id=${req.params.id}`);
    return res.status(404).json({ error: 'Contest not found' });
  }
  console.log(`✅ Found contest: ${contest.title}`);

  const status = computeContestStatus(contest);
  const participantCount = db._raw.contest_participants.filter(p => p.contest_id === contest.id).length;
  const problemIds = JSON.parse(contest.problem_ids);
  console.log(`Contest problems IDs:`, problemIds);
  const problems = problemIds.map(pid => {
    const p = db._raw.problems.find(x => x.id === pid);
    return p ? { id: p.id, title: p.title, slug: p.slug, difficulty: p.difficulty } : null;
  }).filter(Boolean);
  console.log(`Contest problems slugs:`, problems.map(p => p.slug));

  let isRegistered = false;
  let userStanding = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const jwt = require('jsonwebtoken');
      const JWT_SECRET = process.env.JWT_SECRET || 'codearena-secret-key-change-in-production';
      const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
      const user = db._raw.users.find(u => u.id === decoded.id);
      if (user) {
        const part = db._raw.contest_participants.find(p => p.contest_id === contest.id && p.user_id === user.id);
        isRegistered = !!part;
        if (part) {
          const board = buildLeaderboard(contest.id);
          userStanding = board.find(row => row.user_id === user.id) || null;
        }
      }
    } catch (e) {}
  }

  res.json({
    ...contest,
    status,
    participant_count: participantCount,
    problems,
    is_registered: isRegistered,
    user_standing: userStanding
  });
});

/* ============================================================
   POST /contests/:id/register
   ============================================================ */

router.post('/:id/register', authenticateToken, (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const status = computeContestStatus(contest);
  if (status === 'past') {
    return res.status(400).json({ error: 'Contest has already ended. You can practice the problems instead.' });
  }

  const existing = db._raw.contest_participants.find(
    p => p.contest_id === contest.id && p.user_id === req.user.id
  );
  if (existing) {
    return res.status(409).json({ error: 'Already registered for this contest' });
  }

  const id = (db._meta.lastId.contest_participants || 0) + 1;
  db._meta.lastId.contest_participants = id;

  db._raw.contest_participants.push({
    id,
    contest_id: contest.id,
    user_id: req.user.id,
    registered_at: getNow(),
    score: 0,
    penalty: 0,
    finished_at: null
  });

  db._save(db._raw);
  res.json({ message: 'Registered successfully' });
});

/* ============================================================
   GET  /contests/:id/leaderboard
   ============================================================ */

router.get('/:id/leaderboard', (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const board = buildLeaderboard(contest.id);
  res.json({ contest_id: contest.id, status: computeContestStatus(contest), leaderboard: board });
});

/* ============================================================
   POST /contests/:id/submit/:slug
   ============================================================ */

router.post('/:id/submit/:slug', authenticateToken, async (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const status = computeContestStatus(contest);
  if (status === 'upcoming') {
    return res.status(400).json({ error: 'Contest has not started yet' });
  }

  const problem = db._raw.problems.find(p => p.slug === req.params.slug);
  if (!problem) return res.status(404).json({ error: 'Problem not found' });

  const problemIds = JSON.parse(contest.problem_ids);
  if (!problemIds.includes(problem.id)) {
    return res.status(400).json({ error: 'Problem not part of this contest' });
  }

  // For live contests, require registration
  if (status === 'ongoing') {
    const part = db._raw.contest_participants.find(p => p.contest_id === contest.id && p.user_id === req.user.id);
    if (!part) {
      return res.status(403).json({ error: 'You must register for this contest before submitting' });
    }
  }

  const { code, language = 'javascript' } = req.body;
  if (!code) return res.status(400).json({ error: 'Code is required' });

  // Run tests using existing runner logic (inline for simplicity)
  const { exec } = require('child_process');
  const fs = require('fs');
  const path = require('path');
  const os = require('os');

  function wrapJSCode(userCode, input) {
    return `const inputData = \`${input.replace(/`/g, '\\`')}\`;
const lines = inputData.split(/\\r?\\n/);
let lineIndex = 0;
function readLine() { return lines[lineIndex++] || ''; }

${userCode}`;
  }

  function normalizeOutput(output) {
    return output.trim().replace(/\s+/g, ' ');
  }

  async function runTestCase(userCode, input, timeoutMs = 2000) {
    const wrappedCode = wrapJSCode(userCode, input);
    const tmpFile = path.join(os.tmpdir(), `codearena_${Date.now()}_${Math.random().toString(36).slice(2)}.js`);

    try {
      fs.writeFileSync(tmpFile, wrappedCode, 'utf8');
      return new Promise((resolve) => {
        exec(`node "${tmpFile}"`, { timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
          fs.unlinkSync(tmpFile);
          if (error) {
            if (error.killed || error.signal === 'SIGTERM') resolve({ status: 'Time Limit Exceeded', output: '' });
            else resolve({ status: 'Runtime Error', output: stderr || error.message });
            return;
          }
          resolve({ status: 'ok', output: stdout.trim() });
        });
      });
    } catch (err) {
      try { fs.unlinkSync(tmpFile); } catch (e) {}
      return { status: 'Runtime Error', output: err.message };
    }
  }

  const tests = JSON.parse(problem.hidden_tests);
  let passed = 0;
  let totalTime = 0;
  let finalStatus = 'Accepted';

  for (const test of tests) {
    const start = Date.now();
    const result = await runTestCase(code, test.input, problem.time_limit_ms);
    totalTime += Date.now() - start;
    if (result.status !== 'ok') {
      finalStatus = result.status;
      break;
    }
    const match = normalizeOutput(result.output) === normalizeOutput(test.expected);
    if (!match) {
      finalStatus = 'Wrong Answer';
      break;
    }
    passed++;
  }

  if (finalStatus === 'Accepted') passed = tests.length;

  const submissionTimeMinutes = status === 'ongoing'
    ? minutesSince(contest.start_time)
    : null;

  const subId = (db._meta.lastId.contest_submissions || 0) + 1;
  db._meta.lastId.contest_submissions = subId;

  db._raw.contest_submissions.push({
    id: subId,
    contest_id: contest.id,
    user_id: req.user.id,
    problem_id: problem.id,
    code,
    language,
    status: finalStatus,
    runtime_ms: totalTime,
    passed_tests: passed,
    total_tests: tests.length,
    created_at: getNow(),
    submission_time_minutes: submissionTimeMinutes
  });

  // Update participant score/penalty if accepted and live contest
  if (status === 'ongoing' && finalStatus === 'Accepted') {
    const part = db._raw.contest_participants.find(p => p.contest_id === contest.id && p.user_id === req.user.id);
    if (part) {
      const priorSubmissions = db._raw.contest_submissions.filter(
        s => s.contest_id === contest.id && s.user_id === req.user.id && s.problem_id === problem.id && s.id !== subId
      );
      const wrongAttempts = priorSubmissions.filter(s => s.status !== 'Accepted').length;
      part.score = (part.score || 0) + 1;
      part.penalty = (part.penalty || 0) + submissionTimeMinutes + wrongAttempts * 20;
      db._save(db._raw);
    }
  }

  db._save(db._raw);
  res.json({
    submission_id: subId,
    status: finalStatus,
    passed,
    total: tests.length,
    runtime_ms: totalTime,
    language
  });
});

/* ============================================================
   GET  /contests/:id/standings
   ============================================================ */

router.get('/:id/standings', (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const board = buildLeaderboard(contest.id);
  res.json({ contest_id: contest.id, status: computeContestStatus(contest), standings: board });
});

/* ============================================================
   GET  /contests/:id/editorial
   ============================================================ */

router.get('/:id/editorial', authenticateToken, (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const status = computeContestStatus(contest);

  if (status === 'ongoing') {
    return res.status(403).json({ error: 'Editorial will be unlocked after the contest ends' });
  }

  res.json({
    contest_id: contest.id,
    title: contest.title,
    editorial: contest.editorial_content || 'Editorial coming soon...',
    problem_editorials: JSON.parse(contest.problem_ids).map(pid => {
      const p = db._raw.problems.find(x => x.id === pid);
      return {
        problem_id: pid,
        title: p ? p.title : 'Unknown',
        slug: p ? p.slug : '',
        editorial: p ? (p.editorial || 'No editorial available') : 'No editorial available'
      };
    })
  });
});

/* ============================================================
   GET  /contests/:id/solutions/:problem_id
   ============================================================ */

router.get('/:id/solutions/:problem_id', authenticateToken, (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const status = computeContestStatus(contest);
  if (status === 'ongoing') {
    return res.status(403).json({ error: 'Solutions will be available after the contest ends' });
  }

  const problemId = parseInt(req.params.problem_id);
  const problemIds = JSON.parse(contest.problem_ids);
  if (!problemIds.includes(problemId)) {
    return res.status(400).json({ error: 'Invalid problem for this contest' });
  }

  // Get accepted submissions for this problem in the contest
  const subs = db._raw.contest_submissions
    .filter(s => s.contest_id === contest.id && s.problem_id === problemId && s.status === 'Accepted')
    .map(s => {
      const user = db._raw.users.find(u => u.id === s.user_id);
      return {
        username: user ? user.username : 'Unknown',
        avatar_url: user ? user.avatar_url : '',
        language: s.language,
        runtime_ms: s.runtime_ms,
        code: s.code,
        created_at: s.created_at
      };
    });

  res.json({ contest_id: contest.id, problem_id: problemId, solutions: subs });
});

/* ============================================================
   GET  /contests/:id/participants
   ============================================================ */

router.get('/:id/participants', (req, res) => {
  const contest = db._raw.contests.find(c => c.id === parseInt(req.params.id));
  if (!contest) return res.status(404).json({ error: 'Contest not found' });

  const parts = db._raw.contest_participants
    .filter(p => p.contest_id === contest.id)
    .map(p => {
      const user = db._raw.users.find(u => u.id === p.user_id);
      return {
        username: user ? user.username : 'Unknown',
        avatar_url: user ? user.avatar_url : '',
        registered_at: p.registered_at
      };
    });

  res.json({ contest_id: contest.id, participants: parts });
});

module.exports = router;
