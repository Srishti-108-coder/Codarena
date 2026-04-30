/**
 * AI Routes for CodeArena
 * Provides endpoints for AI-powered features
 */

const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const aiService = require('../services/aiService');

const router = express.Router();

/**
 * POST /ai/analyze
 * Analyze a wrong submission and provide specific feedback
 * Body: { problemSlug, userCode, testResults }
 */
router.post('/analyze', authenticateToken, async (req, res) => {
  try {
    const { problemSlug, userCode, testResults } = req.body;

    if (!problemSlug || !userCode || !testResults) {
      return res.status(400).json({
        error: 'Missing required fields: problemSlug, userCode, testResults'
      });
    }

    const analysis = aiService.analyzeSubmission(problemSlug, userCode, testResults);
    res.json(analysis);
  } catch (err) {
    console.error('AI analyze error:', err);
    res.status(500).json({ error: 'Failed to analyze submission' });
  }
});

/**
 * POST /ai/explain
 * Explain a problem step by step without giving solution
 * Body: { problemSlug }
 */
router.post('/explain', async (req, res) => {
  try {
    const { problemSlug } = req.body;

    if (!problemSlug) {
      return res.status(400).json({
        error: 'Missing required field: problemSlug'
      });
    }

    const explanation = aiService.explainProblem(problemSlug);
    res.json(explanation);
  } catch (err) {
    console.error('AI explain error:', err);
    res.status(500).json({ error: 'Failed to explain problem' });
  }
});

/**
 * POST /ai/hint
 * Get progressive hints for a problem
 * Body: { problemSlug, hintLevel }
 */
router.post('/hint', async (req, res) => {
  try {
    const { problemSlug, hintLevel = 1 } = req.body;

    if (!problemSlug) {
      return res.status(400).json({
        error: 'Missing required field: problemSlug'
      });
    }

    const hint = aiService.getHint(problemSlug, parseInt(hintLevel));
    res.json(hint);
  } catch (err) {
    console.error('AI hint error:', err);
    res.status(500).json({ error: 'Failed to get hint' });
  }
});

/**
 * POST /ai/compare
 * Compare user solution with optimal approach
 * Body: { problemSlug, userCode }
 */
router.post('/compare', authenticateToken, async (req, res) => {
  try {
    const { problemSlug, userCode } = req.body;

    if (!problemSlug || !userCode) {
      return res.status(400).json({
        error: 'Missing required fields: problemSlug, userCode'
      });
    }

    const comparison = aiService.compareSolution(problemSlug, userCode);
    res.json(comparison);
  } catch (err) {
    console.error('AI compare error:', err);
    res.status(500).json({ error: 'Failed to compare solution' });
  }
});

/**
 * GET /ai/weakness-report
 * Generate AI Weakness Detector report for the authenticated user
 */
router.get('/weakness-report', authenticateToken, async (req, res) => {
  try {
    const report = aiService.generateWeaknessReport(req.user.id);
    res.json(report);
  } catch (err) {
    console.error('AI weakness report error:', err);
    res.status(500).json({ error: 'Failed to generate weakness report' });
  }
});

module.exports = router;

