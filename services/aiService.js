/**
 * AI Service for CodeArena
 * Provides intelligent code analysis, hints, explanations, and comparisons
 * without requiring external AI APIs.
 */

const db = require('../db');

/**
 * Analyze a wrong submission and provide specific, actionable feedback
 */
function analyzeSubmission(problemSlug, userCode, testResults) {
  const problem = db._raw.problems.find(p => p.slug === problemSlug);
  if (!problem) return { error: 'Problem not found' };

  const failedTests = testResults.filter(r => !r.passed);
  if (failedTests.length === 0) {
    return { feedback: 'All tests passed! Great job!' };
  }

  const feedback = [];
  const codeLines = userCode.split('\n');

  // Analyze each failed test
  failedTests.forEach((test, idx) => {
    const input = test.input;
    const expected = test.expected;
    const actual = test.actual;

    // Detect common patterns in failed tests
    const analysis = analyzeTestFailure(problem, input, expected, actual, codeLines);
    feedback.push({
      testCase: idx + 1,
      input: input.length > 100 ? input.substring(0, 100) + '...' : input,
      expected,
      actual,
      analysis
    });
  });

  // Generate overall feedback
  const overallFeedback = generateOverallFeedback(problem, failedTests, codeLines);

  return {
    status: 'analyzed',
    overallFeedback,
    failedTests: feedback,
    suggestions: generateSuggestions(problem, failedTests, codeLines)
  };
}

/**
 * Analyze a single test failure
 */
function analyzeTestFailure(problem, input, expected, actual, codeLines) {
  const issues = [];

  // Check for empty input
  if (input.trim() === '' || input.trim() === '[]' || input.includes('[]')) {
    issues.push('Your code may not handle empty arrays or inputs correctly.');
  }

  // Check for negative numbers
  if (input.includes('-') && !expected.includes('-')) {
    issues.push('Check how you handle negative numbers — they may need special treatment.');
  }

  // Check for zero
  if (input.includes('0') && !input.includes('10') && !input.includes('20')) {
    issues.push('Edge case with zero values might be unhandled.');
  }

  // Check for single element
  const numbers = input.match(/\d+/g);
  if (numbers && numbers.length === 1) {
    issues.push('Your code may not handle single-element inputs correctly.');
  }

  // Check for off-by-one errors
  if (expected.includes('[') && actual.includes('[')) {
    const expNums = expected.match(/-?\d+/g) || [];
    const actNums = actual.match(/-?\d+/g) || [];
    if (expNums.length !== actNums.length) {
      issues.push('Output array length mismatch — possible off-by-one error or missing elements.');
    }
  }

  // Check for string vs number comparison
  if (expected === 'true' || expected === 'false') {
    if (actual !== 'true' && actual !== 'false') {
      issues.push('Your function should return a boolean (true/false), not a string or number.');
    }
  }

  // Check for empty string handling
  if (input.includes('""') || input.includes("''")) {
    issues.push('Empty string edge case might not be handled.');
  }

  // Find potential problematic lines
  const problematicLines = findProblematicLines(codeLines, problem);

  return {
    issues: issues.length > 0 ? issues : ['Output does not match expected result.'],
    problematicLines,
    hint: getHintForFailure(problem, input, expected, actual)
  };
}

/**
 * Find potentially problematic lines in user code
 */
function findProblematicLines(codeLines, problem) {
  const problematic = [];
  const tags = problem.tags ? problem.tags.toLowerCase() : '';

  codeLines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//')) return;

    // Check for missing edge case handling
    if (tags.includes('array') || tags.includes('string')) {
      if (trimmed.includes('.length') && !codeLines.some(l => l.includes('.length === 0') || l.includes('.length < 1'))) {
        // Flag potential missing empty check
      }
    }

    // Check for common mistakes
    if (trimmed.includes('return') && trimmed.includes('undefined')) {
      problematic.push({ line: idx + 1, reason: 'Returning undefined — check your logic flow.' });
    }

    if (trimmed.includes('console.log')) {
      problematic.push({ line: idx + 1, reason: 'Remove console.log — it may interfere with output.' });
    }

    if (trimmed.includes('==') && !trimmed.includes('===')) {
      problematic.push({ line: idx + 1, reason: 'Using == instead of === can cause type coercion bugs.' });
    }
  });

  return problematic;
}

/**
 * Generate overall feedback summary
 */
function generateOverallFeedback(problem, failedTests, codeLines) {
  const tags = problem.tags ? problem.tags.toLowerCase() : '';
  const feedback = [];

  if (failedTests.length === 1) {
    feedback.push('You\'re very close! Just one test case is failing.');
  } else if (failedTests.length <= 3) {
    feedback.push(`You have ${failedTests.length} failing test cases. Focus on edge cases.`);
  } else {
    feedback.push('Several test cases are failing. Consider revisiting your core algorithm.');
  }

  // Check for missing edge case patterns
  const hasEmptyCheck = codeLines.some(l => l.includes('length === 0') || l.includes('.length < 1') || l.includes('!') && l.includes('length'));
  const hasNullCheck = codeLines.some(l => l.includes('null') || l.includes('undefined'));

  if ((tags.includes('array') || tags.includes('linked list')) && !hasEmptyCheck) {
    feedback.push('Consider adding checks for empty arrays or lists — this is a common edge case.');
  }

  if (!hasNullCheck && (tags.includes('tree') || tags.includes('linked list'))) {
    feedback.push('Make sure you handle null/undefined nodes properly.');
  }

  return feedback;
}

/**
 * Generate specific suggestions
 */
function generateSuggestions(problem, failedTests, codeLines) {
  const suggestions = [];
  const tags = problem.tags ? problem.tags.toLowerCase() : '';

  if (tags.includes('dynamic programming')) {
    suggestions.push('Review your base cases in the DP recurrence relation.');
    suggestions.push('Ensure you\'re memoizing or building the table correctly.');
  }

  if (tags.includes('two pointers')) {
    suggestions.push('Check your pointer initialization and movement conditions.');
    suggestions.push('Make sure pointers don\'t cross incorrectly.');
  }

  if (tags.includes('stack')) {
    suggestions.push('Verify you\'re pushing and popping at the right times.');
    suggestions.push('Check if the stack is empty before peeking/popping.');
  }

  if (tags.includes('recursion')) {
    suggestions.push('Review your base case — it might be missing or incorrect.');
    suggestions.push('Check for infinite recursion — ensure progress toward base case.');
  }

  if (tags.includes('sliding window')) {
    suggestions.push('Verify window expansion and contraction logic.');
    suggestions.push('Check if you\'re updating the result at the right time.');
  }

  if (suggestions.length === 0) {
    suggestions.push('Trace through your code with the failing test case manually.');
    suggestions.push('Check if you\'re modifying the input when you shouldn\'t be.');
  }

  return suggestions;
}

/**
 * Get a contextual hint for a specific failure
 */
function getHintForFailure(problem, input, expected, actual) {
  const tags = problem.tags ? problem.tags.toLowerCase() : '';

  if (actual.includes('undefined') || actual.includes('null')) {
    return 'Your function is returning undefined or null. Check all code paths return a value.';
  }

  if (expected === '[]' && actual !== '[]') {
    return 'Expected empty output but got something else. Check your termination condition.';
  }

  if (expected === '0' && actual !== '0') {
    return 'Expected 0 but got a different result. Check your initialization values.';
  }

  if (tags.includes('array') && input.includes('[]')) {
    return 'Empty array edge case: What should your function return when the input array is empty?';
  }

  return 'Compare the expected output with your actual output carefully. What\'s different?';
}

/**
 * Explain a problem step by step without giving the solution
 */
function explainProblem(problemSlug) {
  const problem = db._raw.problems.find(p => p.slug === problemSlug);
  if (!problem) return { error: 'Problem not found' };

  const explanation = generateExplanation(problem);

  return {
    status: 'explained',
    title: problem.title,
    difficulty: problem.difficulty,
    steps: explanation
  };
}

/**
 * Generate step-by-step explanation
 */
function generateExplanation(problem) {
  const tags = problem.tags ? problem.tags.toLowerCase() : '';
  const steps = [];

  // Step 1: Understanding
  steps.push({
    step: 1,
    title: 'Understand the Problem',
    content: `Read the problem statement carefully. Identify:
• What is the input? (What data are you given?)
• What is the expected output? (What should you return?)
• What are the constraints? (How big can the input be?)`
  });

  // Step 2: Examples
  steps.push({
    step: 2,
    title: 'Work Through Examples',
    content: `Use the provided examples to build intuition:
• Trace through Example 1 manually
• Ask yourself: "Why is this the answer?"
• Try to find a pattern or rule that connects input to output`
  });

  // Step 3: Approach based on tags
  let approachContent = '';
  if (tags.includes('array') && tags.includes('hash table')) {
    approachContent = `This problem involves searching for pairs/elements in an array efficiently.
• Brute force: Check every possible pair (O(n²) time)
• Better approach: Use a hash map to store seen elements (O(n) time)
• Ask yourself: "What information do I need to remember as I iterate?"`;
  } else if (tags.includes('two pointers')) {
    approachContent = `This problem can be solved by maintaining two positions in the data structure.
• Think about: Can sorting help? Or do the pointers need to move in a specific pattern?
• Consider: When should each pointer move? What condition stops the process?`;
  } else if (tags.includes('dynamic programming')) {
    approachContent = `This problem has optimal substructure — the solution can be built from smaller solutions.
• Identify: What is the state? (What defines a subproblem?)
• Find: What is the recurrence relation? (How do subproblems combine?)
• Determine: What are the base cases?`;
  } else if (tags.includes('stack')) {
    approachContent = `This problem involves matching or tracking order — a stack is perfect for "last-in-first-out" scenarios.
• Think: What should trigger a push? What should trigger a pop?
• Consider: What does the stack represent at any point?`;
  } else if (tags.includes('sliding window')) {
    approachContent = `This problem involves finding a contiguous subarray/substring that satisfies a condition.
• Think: How do I expand the window? When do I shrink it?
• Consider: What information do I need to maintain about the current window?`;
  } else if (tags.includes('recursion')) {
    approachContent = `This problem can be broken down into smaller versions of itself.
• Identify: What is the base case? (When can I stop recursing?)
• Find: How does the problem get smaller with each recursive call?
• Consider: Are there overlapping subproblems that could benefit from memoization?`;
  } else {
    approachContent = `Break the problem into smaller steps:
• What is the simplest version of this problem?
• Can you solve it for a small input (n=1, n=2)?
• What pattern emerges as the input grows?`;
  }

  steps.push({
    step: 3,
    title: 'Choose an Approach',
    content: approachContent
  });

  // Step 4: Edge Cases
  steps.push({
    step: 4,
    title: 'Consider Edge Cases',
    content: `Before coding, think about tricky inputs:
• Empty input (empty array, empty string, zero)
• Minimum and maximum values
• All elements the same
• Single element
• Negative numbers (if applicable)

Ask: "Will my approach work for ALL valid inputs?"`
  });

  // Step 5: Implementation Tips
  steps.push({
    step: 5,
    title: 'Implementation Tips',
    content: `As you code:
• Start with the core logic, then add edge case handling
• Use meaningful variable names
• Test with the examples as you go
• If stuck, add console.log statements to trace execution`
  });

  return steps;
}

/**
 * Get progressive hints for a problem
 */
function getHint(problemSlug, hintLevel = 1) {
  const problem = db._raw.problems.find(p => p.slug === problemSlug);
  if (!problem) return { error: 'Problem not found' };

  const hints = getProblemHints(problem);
  const maxLevel = hints.length;

  if (hintLevel > maxLevel) {
    return {
      status: 'max_reached',
      message: 'No more hints available. Try solving with what you know!',
      nextLevel: null
    };
  }

  return {
    status: 'hint',
    level: hintLevel,
    totalLevels: maxLevel,
    hint: hints[hintLevel - 1],
    nextLevel: hintLevel < maxLevel ? hintLevel + 1 : null
  };
}

/**
 * Get hints for a specific problem
 */
function getProblemHints(problem) {
  const tags = problem.tags ? problem.tags.toLowerCase() : '';
  const title = problem.title.toLowerCase();

  // Problem-specific hints
  if (title.includes('two sum')) {
    return [
      'Think about what information you need to find two numbers that add up to the target.',
      'As you iterate through the array, what if you could instantly check if the complement (target - current) exists?',
      'Use a hash map to store numbers you\'ve seen and their indices. For each number, check if (target - num) is in the map.'
    ];
  }

  if (title.includes('reverse string') || title.includes('reverse')) {
    return [
      'You need to swap elements from both ends moving toward the center.',
      'Use two pointers: one at the start, one at the end. Swap and move both pointers inward.',
      'Two-pointer approach: Initialize left=0, right=length-1. Swap s[left] and s[right], then left++, right--. Stop when left >= right.'
    ];
  }

  if (title.includes('fibonacci')) {
    return [
      'F(n) = F(n-1) + F(n-2). Think about how to avoid recalculating the same values.',
      'Store previously computed Fibonacci numbers to avoid redundant calculations (memoization).',
      'Use dynamic programming: Start from F(0)=0, F(1)=1, and iteratively build up to F(n). Time: O(n), Space: O(1) with variables.'
    ];
  }

  if (title.includes('valid parentheses')) {
    return [
      'Every opening bracket needs a matching closing bracket in the correct order.',
      'Use a stack: Push opening brackets. When you see a closing bracket, check if it matches the top of the stack.',
      `Stack approach: Push '(', '{', '['. For ')', '}', ']', pop and check match. String is valid if stack is empty at the end.`
    ];
  }

  if (title.includes('merge two sorted')) {
    return [
      'You have two sorted lists. Think about how merge sort merges two sorted halves.',
      'Compare the heads of both lists. Take the smaller one and advance that list\'s pointer.',
      'Two-pointer merge: Compare current nodes of both lists. Append smaller to result, advance that pointer. When one list is exhausted, append the rest of the other.'
    ];
  }

  if (title.includes('longest substring')) {
    return [
      'You need to find the longest contiguous substring with all unique characters.',
      'Use a sliding window: Expand the right pointer, but if you see a duplicate, shrink from the left until the window is valid again.',
      'Sliding window with hash set: Maintain window [left, right]. Add chars to set. If duplicate found, remove chars from left until valid. Track max length.'
    ];
  }

  if (title.includes('container')) {
    return [
      'The water container area is determined by the shorter line and the distance between lines.',
      'Two pointers from both ends: Calculate area, then move the pointer at the shorter line inward (hoping to find a taller line).',
      'Two-pointer greedy: left=0, right=n-1. Area = min(height[left], height[right]) * (right-left). Move the pointer with smaller height. Track max area.'
    ];
  }

  if (title.includes('3sum')) {
    return [
      'You need three numbers that sum to zero. Fix one number, then find two numbers that sum to its negative.',
      'Sort the array first. For each element, use two pointers to find pairs that sum to the negative of that element.',
      'Sort + Two pointers: For each i, set left=i+1, right=n-1. Find pairs where nums[i] + nums[left] + nums[right] == 0. Skip duplicates to avoid duplicate triplets.'
    ];
  }

  if (title.includes('trapping rain water')) {
    return [
      'Water trapped at each position depends on the maximum height to its left and right.',
      'For each position, water = min(maxLeft, maxRight) - height[i]. Think about precomputing these.',
      'Two-pointer approach: Track leftMax and rightMax. Move the pointer at the smaller max. Water at that position = max - height[pointer]. Time: O(n), Space: O(1).'
    ];
  }

  if (title.includes('median')) {
    return [
      'You need to find the median of two sorted arrays without merging them completely.',
      'Use binary search on the smaller array to find the correct partition point.',
      'Binary search partition: Partition both arrays such that left half has equal (or one more) elements than right half. Median is max(left) or average of max(left) and min(right).'
    ];
  }

  if (title.includes('palindrome')) {
    return [
      'A palindrome reads the same forwards and backwards.',
      'Negative numbers are never palindromes (the minus sign breaks symmetry).',
      'Reverse half the number and compare with the other half. Or convert to string and use two pointers. Handle negatives and trailing zeros.'
    ];
  }

  if (title.includes('roman')) {
    return [
      'Roman numerals are usually additive, but subtractive combinations exist (IV=4, IX=9, etc.).',
      'Iterate left to right. If current value < next value, subtract current; otherwise, add current.',
      'Single pass: If s[i] < s[i+1], subtract s[i] from total; else add s[i]. Add the last character always.'
    ];
  }

  // Generic hints based on tags
  if (tags.includes('hash table')) {
    return [
      'Consider using a hash map to store and lookup values in O(1) time.',
      'What information do you need to store for each element to solve this efficiently?',
      'Use a hash map to trade space for time, reducing complexity from O(n²) to O(n).'
    ];
  }

  if (tags.includes('two pointers')) {
    return [
      'Two pointers can help when you need to compare or pair elements.',
      'Consider sorting first, or placing pointers at both ends and moving them strategically.',
      'Initialize two pointers and move them based on a condition until they meet or cross.'
    ];
  }

  if (tags.includes('dynamic programming')) {
    return [
      'Look for overlapping subproblems and optimal substructure.',
      'Define a state (dp[i]) that represents the solution to a subproblem.',
      'Find the recurrence relation and base cases, then build the solution bottom-up or use memoization.'
    ];
  }

  if (tags.includes('stack')) {
    return [
      'A stack is useful for problems involving matching, nesting, or reverse order.',
      'Think about what should be pushed and what should trigger a pop.',
      'Use the stack to keep track of elements that need to be matched or processed in LIFO order.'
    ];
  }

  if (tags.includes('sliding window')) {
    return [
      'Maintain a window [left, right] that satisfies a condition.',
      'Expand the window by moving right, then shrink from left if the condition is violated.',
      'Track the state of the current window (e.g., character counts) and update as the window moves.'
    ];
  }

  if (tags.includes('binary search')) {
    return [
      'Can you divide the search space in half at each step?',
      'Define the search range and update it based on a comparison with the middle element.',
      'Binary search: While low <= high, check mid. If target > mid, search right half; else search left half.'
    ];
  }

  // Default generic hints
  return [
    'Break the problem into smaller, manageable parts.',
    'Consider the brute force approach first, then think about optimizations.',
    'Look for patterns in the examples and think about which data structure or algorithm fits best.'
  ];
}

/**
 * Compare user solution with optimal approach
 */
function compareSolution(problemSlug, userCode) {
  const problem = db._raw.problems.find(p => p.slug === problemSlug);
  if (!problem) return { error: 'Problem not found' };

  const optimal = getOptimalSolution(problem);
  const userAnalysis = analyzeUserCode(userCode, problem);

  return {
    status: 'compared',
    problem: problem.title,
    userAnalysis,
    optimalApproach: optimal,
    comparison: generateComparison(userAnalysis, optimal)
  };
}

/**
 * Analyze user's code for complexity and patterns
 */
function analyzeUserCode(code, problem) {
  const lines = code.split('\n');
  const analysis = {
    linesOfCode: lines.filter(l => l.trim() && !l.trim().startsWith('//')).length,
    hasComments: lines.some(l => l.trim().startsWith('//')),
    usesRecursion: code.includes('function') && code.includes('return') && lines.some(l => l.includes(problem.title.toLowerCase().split(' ')[0]) || l.includes('fib') || l.includes('merge') || l.includes('reverse')),
    usesLoop: code.includes('for') || code.includes('while'),
    usesMap: code.includes('Map') || code.includes('map') || code.includes('{}'),
    usesSort: code.includes('sort'),
    timeComplexity: 'Unknown',
    spaceComplexity: 'Unknown'
  };

  // Estimate complexity
  const tags = problem.tags ? problem.tags.toLowerCase() : '';

  if (tags.includes('dynamic programming') && code.includes('for')) {
    analysis.timeComplexity = 'O(n) or O(n²) — likely correct for DP';
    analysis.spaceComplexity = code.includes('Array') || code.includes('[]') ? 'O(n)' : 'O(1) or O(n)';
  } else if (tags.includes('hash table') && (code.includes('Map') || code.includes('map'))) {
    analysis.timeComplexity = 'O(n) — good use of hash map';
    analysis.spaceComplexity = 'O(n) — storing elements in map';
  } else if (tags.includes('two pointers') && code.includes('while')) {
    analysis.timeComplexity = 'O(n) or O(n log n) if sorted';
    analysis.spaceComplexity = 'O(1) — two pointers use constant space';
  } else if (code.includes('for') && code.includes('for')) {
    analysis.timeComplexity = 'O(n²) — nested loops detected';
    analysis.spaceComplexity = 'O(1) or O(n)';
  } else if (code.includes('for') || code.includes('while')) {
    analysis.timeComplexity = 'O(n) — single loop';
    analysis.spaceComplexity = 'O(1) — likely constant space';
  }

  return analysis;
}

/**
 * Get optimal solution info for a problem
 */
function getOptimalSolution(problem) {
  const tags = problem.tags ? problem.tags.toLowerCase() : '';
  const title = problem.title.toLowerCase();

  let approach = '';
  let timeComplexity = '';
  let spaceComplexity = '';
  let keyInsight = '';

  if (title.includes('two sum')) {
    approach = 'Hash Map (One Pass)';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(n)';
    keyInsight = 'Store each number and its index in a hash map. For each number, check if (target - num) exists in the map.';
  } else if (title.includes('reverse string')) {
    approach = 'Two Pointers (In-place Swap)';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'Swap characters from both ends moving toward the center. No extra space needed.';
  } else if (title.includes('fibonacci')) {
    approach = 'Dynamic Programming (Iterative)';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'Iteratively compute F(i) using two variables instead of recursion or full array.';
  } else if (title.includes('valid parentheses')) {
    approach = 'Stack';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(n)';
    keyInsight = 'Push opening brackets. On closing bracket, pop and check match. Valid if stack is empty.';
  } else if (title.includes('merge two sorted')) {
    approach = 'Two-Pointer Merge';
    timeComplexity = 'O(n + m)';
    spaceComplexity = 'O(1) for linked list, O(n+m) for array';
    keyInsight = 'Compare heads, take smaller, advance pointer. Append remaining list when one is exhausted.';
  } else if (title.includes('longest substring')) {
    approach = 'Sliding Window with Hash Set';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(min(m, n)) where m is charset size';
    keyInsight = 'Expand window with right pointer. If duplicate found, shrink from left until valid. Track max length.';
  } else if (title.includes('container')) {
    approach = 'Two Pointers (Greedy)';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'Move pointer at shorter line inward — the area is limited by the shorter line.';
  } else if (title.includes('3sum')) {
    approach = 'Sort + Two Pointers';
    timeComplexity = 'O(n²)';
    spaceComplexity = 'O(1) excluding output';
    keyInsight = 'Sort array. For each i, use two pointers to find pairs summing to -nums[i]. Skip duplicates.';
  } else if (title.includes('trapping rain water')) {
    approach = 'Two Pointers (Optimal)';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'Track leftMax and rightMax. Process the side with smaller max. Water = max - height[pointer].';
  } else if (title.includes('median')) {
    approach = 'Binary Search on Partition';
    timeComplexity = 'O(log(min(m,n)))';
    spaceComplexity = 'O(1)';
    keyInsight = 'Partition both arrays so left half has half the elements. Median from boundary elements.';
  } else if (title.includes('palindrome')) {
    approach = 'Reverse Half';
    timeComplexity = 'O(log n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'Reverse half the digits and compare. Handle negatives and trailing zeros.';
  } else if (title.includes('roman')) {
    approach = 'Single Pass with Lookahead';
    timeComplexity = 'O(n)';
    spaceComplexity = 'O(1)';
    keyInsight = 'If current < next, subtract current; else add current. Add last character always.';
  } else {
    approach = 'Optimal approach depends on constraints';
    timeComplexity = 'Varies';
    spaceComplexity = 'Varies';
    keyInsight = 'Consider the most efficient data structure for the operations needed.';
  }

  return {
    approach,
    timeComplexity,
    spaceComplexity,
    keyInsight,
    tags: problem.tags
  };
}

/**
 * Generate comparison between user and optimal
 */
function generateComparison(userAnalysis, optimal) {
  const comparison = [];

  if (userAnalysis.timeComplexity.includes('O(n²)') && (optimal.timeComplexity.includes('O(n)') || optimal.timeComplexity.includes('O(log'))) {
    comparison.push('Your solution has higher time complexity than optimal. Consider using a more efficient data structure or algorithm.');
  }

  if (userAnalysis.spaceComplexity.includes('O(n)') && optimal.spaceComplexity.includes('O(1)')) {
    comparison.push('The optimal solution uses constant space. Can you optimize your space usage?');
  }

  if (!userAnalysis.hasComments) {
    comparison.push('Adding comments would make your code more readable and maintainable.');
  }

  if (userAnalysis.linesOfCode > 30 && optimal.timeComplexity.includes('O(n)')) {
    comparison.push('Your solution is quite long. The optimal approach is more concise — look for redundant logic.');
  }

  if (comparison.length === 0) {
    comparison.push('Your solution looks good! Compare your approach with the optimal solution above.');
  }

  return comparison;
}

/**
 * Generate AI Weakness Detector Report for a user
 * Tracks all problems attempted across topics, generates a personalised
 * weakness report, recommends a 7-day revision plan, and returns heatmap data.
 */
function generateWeaknessReport(userId) {
  const submissions = db._raw.submissions.filter(s => s.user_id === userId);
  const problems = db._raw.problems;

  if (submissions.length === 0) {
    return {
      status: 'no_data',
      message: 'No submissions found. Start solving problems to get your weakness report!',
      heatmap: [],
      weaknesses: [],
      revisionPlan: []
    };
  }

  // Aggregate per tag
  const tagStats = {};
  const tagProblems = {}; // store problem references for recommendations

  submissions.forEach(sub => {
    const problem = problems.find(p => p.id === sub.problem_id);
    if (!problem || !problem.tags) return;

    const tags = problem.tags.split(',').map(t => t.trim());
    tags.forEach(tag => {
      if (!tagStats[tag]) {
        tagStats[tag] = { tag, attempts: 0, accepted: 0, failed: 0, problems: [] };
      }
      tagStats[tag].attempts++;
      tagStats[tag].problems.push({
        title: problem.title,
        slug: problem.slug,
        difficulty: problem.difficulty,
        status: sub.status
      });
      if (sub.status === 'Accepted') {
        tagStats[tag].accepted++;
      } else {
        tagStats[tag].failed++;
      }
    });
  });

  const tagArray = Object.values(tagStats).map(t => {
    const failureRate = t.attempts > 0 ? Math.round((t.failed / t.attempts) * 100) : 0;
    const successRate = t.attempts > 0 ? Math.round((t.accepted / t.attempts) * 100) : 0;
    return { ...t, failureRate, successRate };
  });

  // Identify weaknesses (topics with >= 2 attempts and highest failure rates)
  const weaknesses = tagArray
    .filter(t => t.attempts >= 2 && t.failureRate > 0)
    .sort((a, b) => b.failureRate - a.failureRate);

  // Detect sub-patterns (e.g., 2D grids, recursion, etc.)
  const subPatterns = detectSubPatterns(submissions, problems);

  // Generate personalised weakness messages
  const weaknessMessages = [];
  weaknesses.slice(0, 3).forEach(w => {
    let message = `You fail ${w.failureRate}% of ${w.tag} problems.`;
    const pattern = subPatterns.find(p => p.tag === w.tag);
    if (pattern && pattern.subPattern) {
      message += ` Particularly ones involving ${pattern.subPattern}.`;
    }
    weaknessMessages.push({
      tag: w.tag,
      message,
      failureRate: w.failureRate,
      attempts: w.attempts,
      accepted: w.accepted,
      failed: w.failed
    });
  });

  // Heatmap data
  const heatmap = tagArray.map(t => ({
    tag: t.tag,
    attempts: t.attempts,
    successRate: t.successRate,
    failureRate: t.failureRate
  })).sort((a, b) => b.attempts - a.attempts);

  // 7-day revision plan
  const revisionPlan = generateRevisionPlan(weaknesses, tagArray, problems);

  return {
    status: 'success',
    totalSubmissions: submissions.length,
    heatmap,
    weaknesses: weaknessMessages,
    subPatterns,
    revisionPlan
  };
}

/**
 * Detect sub-patterns within failed submissions (e.g., 2D grids, recursion)
 */
function detectSubPatterns(submissions, problems) {
  const patterns = [];
  const tagProblemMap = {};

  submissions.filter(s => s.status !== 'Accepted').forEach(sub => {
    const problem = problems.find(p => p.id === sub.problem_id);
    if (!problem || !problem.tags) return;
    const tags = problem.tags.split(',').map(t => t.trim());
    tags.forEach(tag => {
      if (!tagProblemMap[tag]) tagProblemMap[tag] = [];
      tagProblemMap[tag].push(problem);
    });
  });

  Object.keys(tagProblemMap).forEach(tag => {
    const pros = tagProblemMap[tag];
    const desc = pros.map(p => (p.description + ' ' + p.title).toLowerCase()).join(' ');
    let subPattern = null;

    if (desc.includes('2d') || desc.includes('grid') || desc.includes('matrix')) {
      subPattern = '2D grids';
    } else if (desc.includes('tree') && (desc.includes('depth') || desc.includes('level'))) {
      subPattern = 'tree depth/traversal';
    } else if (desc.includes('recursion') || desc.includes('recursive')) {
      subPattern = 'recursive structures';
    } else if (desc.includes('sliding window') || desc.includes('substring')) {
      subPattern = 'sliding window patterns';
    } else if (desc.includes('stack') && desc.includes('parentheses')) {
      subPattern = 'parentheses matching';
    } else if (desc.includes('empty') || desc.includes('edge case')) {
      subPattern = 'edge cases';
    }

    if (subPattern) {
      patterns.push({ tag, subPattern, count: pros.length });
    }
  });

  return patterns;
}

/**
 * Generate a 7-day revision plan based on weaknesses
 */
function generateRevisionPlan(weaknesses, allTagStats, problems) {
  const plan = [];
  const weakTags = weaknesses.map(w => w.tag);
  const allTags = allTagStats.map(t => t.tag);

  // Fill 7 days prioritising weakest topics
  for (let day = 1; day <= 7; day++) {
    let topic;
    let reason;

    if (day <= weakTags.length) {
      topic = weakTags[day - 1];
      reason = `Focus on ${topic} — your weakest area with ${weaknesses[day - 1].failureRate}% failure rate.`;
    } else if (day <= allTags.length) {
      topic = allTags[day - 1];
      const stat = allTagStats.find(t => t.tag === topic);
      reason = `Review ${topic} to maintain your ${stat.successRate}% success rate.`;
    } else {
      topic = 'Mixed Practice';
      reason = 'Practice a mix of problems to keep all skills sharp.';
    }

    // Recommend specific problems (unsolved or failed)
    const recommendedProblems = getRecommendedProblems(topic, problems, weaknesses);

    plan.push({
      day,
      topic,
      reason,
      recommendedProblems
    });
  }

  return plan;
}

/**
 * Recommend problems for a topic based on user's history
 */
function getRecommendedProblems(topic, problems, weaknesses) {
  // Find problems with this tag that the user hasn't solved yet or failed
  const weakTag = weaknesses.find(w => w.tag === topic);
  let candidates = [];

  if (weakTag && weakTag.problems) {
    const failedSlugs = new Set(
      weakTag.problems.filter(p => p.status !== 'Accepted').map(p => p.slug)
    );
    candidates = problems
      .filter(p => p.tags && p.tags.includes(topic) && failedSlugs.has(p.slug))
      .slice(0, 2);
  }

  // If not enough, pick any problem with this tag
  if (candidates.length < 2) {
    const more = problems
      .filter(p => p.tags && p.tags.includes(topic) && !candidates.some(c => c.id === p.id))
      .slice(0, 2 - candidates.length);
    candidates = candidates.concat(more);
  }

  return candidates.map(p => ({
    title: p.title,
    slug: p.slug,
    difficulty: p.difficulty
  }));
}

module.exports = {
  analyzeSubmission,
  explainProblem,
  getHint,
  compareSolution,
  generateWeaknessReport
};

