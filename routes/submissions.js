const express = require('express');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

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

async function runTestCase(userCode, input, language, timeoutMs = 2000) {
  if (language !== 'javascript') {
    return { status: 'Runtime Error', output: 'Only JavaScript is supported in this version' };
  }

  const wrappedCode = wrapJSCode(userCode, input);
  const tmpFile = path.join(os.tmpdir(), `codearena_${Date.now()}_${Math.random().toString(36).slice(2)}.js`);

  try {
    fs.writeFileSync(tmpFile, wrappedCode, 'utf8');

    return new Promise((resolve) => {
      const node = exec(`node "${tmpFile}"`, {
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024
      }, (error, stdout, stderr) => {
        fs.unlinkSync(tmpFile);

        if (error) {
          if (error.killed || error.signal === 'SIGTERM') {
            resolve({ status: 'Time Limit Exceeded', output: '' });
          } else {
            resolve({ status: 'Runtime Error', output: stderr || error.message });
          }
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

async function runAllTests(userCode, tests, language, timeLimitMs) {
  const results = [];
  let passed = 0;
  const startTime = Date.now();

  for (const test of tests) {
    const result = await runTestCase(userCode, test.input, language, timeLimitMs);
    const totalTime = Date.now() - startTime;

    if (result.status !== 'ok') {
      return { status: result.status, results, passed, total_tests: tests.length, runtime_ms: totalTime };
    }

    const match = normalizeOutput(result.output) === normalizeOutput(test.expected);
    results.push({ input: test.input, expected: test.expected, actual: result.output, passed: match });

    if (match) passed++;
  }

  const totalTime = Date.now() - startTime;
  const status = passed === tests.length ? 'Accepted' : 'Wrong Answer';
  return { status, results, passed, total_tests: tests.length, runtime_ms: totalTime };
}

router.post('/run/:slug', authenticateToken, async (req, res) => {
  const { code, language = 'javascript' } = req.body;
  const { slug } = req.params;

  if (!code) {
    return res.status(400).json({ error: 'Code is required' });
  }

  const problem = db._raw.problems.find(p => p.slug === slug);
  if (!problem) {
    return res.status(404).json({ error: 'Problem not found' });
  }

  const tests = JSON.parse(problem.sample_tests);
  const result = await runAllTests(code, tests, language, problem.time_limit_ms);

  res.json({
    status: result.status,
    results: result.results,
    passed: result.passed,
    total: result.total_tests,
    runtime_ms: result.runtime_ms,
    language
  });
});

router.post('/submit/:slug', authenticateToken, async (req, res) => {
  const { code, language = 'javascript' } = req.body;
  const { slug } = req.params;

  if (!code) {
    return res.status(400).json({ error: 'Code is required' });
  }

  const problem = db._raw.problems.find(p => p.slug === slug);
  if (!problem) {
    return res.status(404).json({ error: 'Problem not found' });
  }

  const tests = JSON.parse(problem.hidden_tests);
  const result = await runAllTests(code, tests, language, problem.time_limit_ms);

  // Record submission
  const submissionId = (db._meta.lastId.submissions || 0) + 1;
  db._meta.lastId.submissions = submissionId;

  const submission = {
    id: submissionId,
    user_id: req.user.id,
    problem_id: problem.id,
    code,
    language,
    status: result.status,
    runtime_ms: result.runtime_ms,
    passed_tests: result.passed,
    total_tests: result.total_tests,
    created_at: new Date().toISOString()
  };

  db._raw.submissions.push(submission);
  db._save(db._raw);

  // Update user stats if accepted
  if (result.status === 'Accepted') {
    const existing = db._raw.submissions.filter(s => s.user_id === req.user.id && s.problem_id === problem.id && s.status === 'Accepted');
    if (existing.length === 1) { // First time solving this problem
      const user = db._raw.users.find(u => u.id === req.user.id);
      if (user) {
        user.problems_solved = (user.problems_solved || 0) + 1;
        user.rating = (user.rating || 1500) + 10;
        db._save(db._raw);
      }
    }
  }

  res.json({
    submission_id: submissionId,
    status: result.status,
    passed: result.passed,
    total: result.total_tests,
    runtime_ms: result.runtime_ms,
    language
  });
});

router.get('/history', authenticateToken, (req, res) => {
  const { problem_slug, page = 1, limit = 20 } = req.query;

  let submissions = db._raw.submissions.filter(s => s.user_id === req.user.id);

  if (problem_slug) {
    const problem = db._raw.problems.find(p => p.slug === problem_slug);
    if (problem) {
      submissions = submissions.filter(s => s.problem_id === problem.id);
    }
  }

  submissions = submissions
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit))
    .map(s => {
      const problem = db._raw.problems.find(p => p.id === s.problem_id);
      return {
        ...s,
        problem_title: problem ? problem.title : 'Unknown',
        problem_slug: problem ? problem.slug : ''
      };
    });

  res.json(submissions);
});

router.get('/:id', authenticateToken, (req, res) => {
  const submission = db._raw.submissions.find(s => s.id === parseInt(req.params.id) && s.user_id === req.user.id);

  if (!submission) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  const problem = db._raw.problems.find(p => p.id === submission.problem_id);
  res.json({
    ...submission,
    problem_title: problem ? problem.title : 'Unknown',
    problem_slug: problem ? problem.slug : ''
  });
});

module.exports = router;

