const db = require('./db');
const bcrypt = require('bcryptjs');

function seed() {
  console.log('Seeding database...');

  // Ensure tables exist
  if (!db._raw.users) db._raw.users = [];
  if (!db._raw.problems) db._raw.problems = [];
  if (!db._raw.contests) db._raw.contests = [];
  if (!db._raw.submissions) db._raw.submissions = [];
  if (!db._raw.discussions) db._raw.discussions = [];
  if (!db._raw.notes) db._raw.notes = [];
  if (!db._raw.contest_participants) db._raw.contest_participants = [];
  if (!db._raw.contest_submissions) db._raw.contest_submissions = [];
  if (!db._meta) db._meta = { lastId: {} };
  if (!db._meta.lastId) db._meta.lastId = {};

  // Create admin user
  const adminHash = bcrypt.hashSync('admin123', 10);
  const userHash = bcrypt.hashSync('user123', 10);

  const existingUsers = db._raw.users;
  if (existingUsers.length === 0) {
    db._raw.users.push(
      { id: 1, username: 'admin', email: 'admin@codearena.com', password_hash: adminHash, avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin', rating: 2000, problems_solved: 15, created_at: new Date().toISOString() },
      { id: 2, username: 'demo_user', email: 'demo@codearena.com', password_hash: userHash, avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo', rating: 1500, problems_solved: 5, created_at: new Date().toISOString() }
    );
    db._meta.lastId.users = 2;
    console.log('Users seeded.');
  }

  const problems = [
    {
      id: 1,
      title: 'Two Sum',
      slug: 'two-sum',
      description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice.\n\nYou can return the answer in any order.',
      difficulty: 'Easy',
      tags: 'Array,Hash Table',
      examples: JSON.stringify([
        { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].' },
        { input: 'nums = [3,2,4], target = 6', output: '[1,2]' },
        { input: 'nums = [3,3], target = 6', output: '[0,1]' }
      ]),
      constraints: '2 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9\n-10^9 <= target <= 10^9\nOnly one valid answer exists.',
      sample_tests: JSON.stringify([
        { input: '[2,7,11,15]\n9', expected: '[0,1]' },
        { input: '[3,2,4]\n6', expected: '[1,2]' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[3,3]\n6', expected: '[0,1]' },
        { input: '[1,2,3,4,5]\n9', expected: '[3,4]' },
        { input: '[-1,-2,-3,-4,-5]\n-8', expected: '[2,4]' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      title: 'Reverse String',
      slug: 'reverse-string',
      description: 'Write a function that reverses a string. The input string is given as an array of characters s.\n\nYou must do this by modifying the input array in-place with O(1) extra memory.',
      difficulty: 'Easy',
      tags: 'Two Pointers,String',
      examples: JSON.stringify([
        { input: 's = ["h","e","l","l","o"]', output: '["o","l","l","e","h"]' },
        { input: 's = ["H","a","n","n","a","h"]', output: '["h","a","n","n","a","H"]' }
      ]),
      constraints: '1 <= s.length <= 10^5\ns[i] is a printable ascii character.',
      sample_tests: JSON.stringify([
        { input: 'hello', expected: 'olleh' },
        { input: 'world', expected: 'dlrow' }
      ]),
      hidden_tests: JSON.stringify([
        { input: 'a', expected: 'a' },
        { input: 'racecar', expected: 'racecar' },
        { input: 'programming', expected: 'gnimmargorp' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 3,
      title: 'Fibonacci Number',
      slug: 'fibonacci-number',
      description: 'The Fibonacci numbers, commonly denoted F(n) form a sequence, called the Fibonacci sequence, such that each number is the sum of the two preceding ones, starting from 0 and 1.\n\nGiven n, calculate F(n).',
      difficulty: 'Easy',
      tags: 'Math,Dynamic Programming,Recursion',
      examples: JSON.stringify([
        { input: 'n = 2', output: '1', explanation: 'F(2) = F(1) + F(0) = 1 + 0 = 1.' },
        { input: 'n = 3', output: '2', explanation: 'F(3) = F(2) + F(1) = 1 + 1 = 2.' },
        { input: 'n = 4', output: '3', explanation: 'F(4) = F(3) + F(2) = 2 + 1 = 3.' }
      ]),
      constraints: '0 <= n <= 30',
      sample_tests: JSON.stringify([
        { input: '2', expected: '1' },
        { input: '4', expected: '3' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '0', expected: '0' },
        { input: '1', expected: '1' },
        { input: '10', expected: '55' },
        { input: '20', expected: '6765' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 4,
      title: 'Valid Parentheses',
      slug: 'valid-parentheses',
      description: "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.\n\nAn input string is valid if:\n1. Open brackets must be closed by the same type of brackets.\n2. Open brackets must be closed in the correct order.\n3. Every close bracket has a corresponding open bracket of the same type.",
      difficulty: 'Easy',
      tags: 'String,Stack',
      examples: JSON.stringify([
        { input: 's = "()"', output: 'true' },
        { input: 's = "()[]{}"', output: 'true' },
        { input: 's = "(]"', output: 'false' }
      ]),
      constraints: '1 <= s.length <= 10^4\ns consists of parentheses only.',
      sample_tests: JSON.stringify([
        { input: '()', expected: 'true' },
        { input: '()[]{}', expected: 'true' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '(]', expected: 'false' },
        { input: '([)]', expected: 'false' },
        { input: '{[]}', expected: 'true' },
        { input: '((()))', expected: 'true' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 5,
      title: 'Merge Two Sorted Lists',
      slug: 'merge-two-sorted-lists',
      description: 'You are given the heads of two sorted linked lists list1 and list2.\n\nMerge the two lists into one sorted list. The list should be made by splicing together the nodes of the first two lists.\n\nReturn the head of the merged linked list.\n\nFor this problem, represent the linked list as an array and return the merged array.',
      difficulty: 'Easy',
      tags: 'Linked List,Recursion',
      examples: JSON.stringify([
        { input: 'list1 = [1,2,4], list2 = [1,3,4]', output: '[1,1,2,3,4,4]' },
        { input: 'list1 = [], list2 = []', output: '[]' },
        { input: 'list1 = [], list2 = [0]', output: '[0]' }
      ]),
      constraints: 'The number of nodes in both lists is in the range [0, 50].\n-100 <= Node.val <= 100\nBoth list1 and list2 are sorted in non-decreasing order.',
      sample_tests: JSON.stringify([
        { input: '[1,2,4]\n[1,3,4]', expected: '[1,1,2,3,4,4]' },
        { input: '[]\n[]', expected: '[]' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[]\n[0]', expected: '[0]' },
        { input: '[1,3,5]\n[2,4,6]', expected: '[1,2,3,4,5,6]' },
        { input: '[1,2,3]\n[4,5,6]', expected: '[1,2,3,4,5,6]' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 6,
      title: 'Longest Substring Without Repeating Characters',
      slug: 'longest-substring-without-repeating-characters',
      description: 'Given a string s, find the length of the longest substring without repeating characters.',
      difficulty: 'Medium',
      tags: 'Hash Table,String,Sliding Window',
      examples: JSON.stringify([
        { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", with the length of 3.' },
        { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b", with the length of 1.' },
        { input: 's = "pwwkew"', output: '3', explanation: 'The answer is "wke", with the length of 3.' }
      ]),
      constraints: '0 <= s.length <= 5 * 10^4\ns consists of English letters, digits, symbols and spaces.',
      sample_tests: JSON.stringify([
        { input: 'abcabcbb', expected: '3' },
        { input: 'bbbbb', expected: '1' }
      ]),
      hidden_tests: JSON.stringify([
        { input: 'pwwkew', expected: '3' },
        { input: '', expected: '0' },
        { input: 'abcdef', expected: '6' },
        { input: 'abba', expected: '2' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 7,
      title: 'Container With Most Water',
      slug: 'container-with-most-water',
      description: 'You are given an integer array height of length n. There are n vertical lines drawn such that the two endpoints of the ith line are (i, 0) and (i, height[i]).\n\nFind two lines that together with the x-axis form a container, such that the container contains the most water.\n\nReturn the maximum amount of water a container can store.\n\nNotice that you may not slant the container.',
      difficulty: 'Medium',
      tags: 'Array,Two Pointers,Greedy',
      examples: JSON.stringify([
        { input: 'height = [1,8,6,2,5,4,8,3,7]', output: '49', explanation: 'The above vertical lines are represented by array [1,8,6,2,5,4,8,3,7]. In this case, the max area of water the container can contain is 49.' },
        { input: 'height = [1,1]', output: '1' }
      ]),
      constraints: 'n == height.length\n2 <= n <= 10^5\n0 <= height[i] <= 10^4',
      sample_tests: JSON.stringify([
        { input: '[1,8,6,2,5,4,8,3,7]', expected: '49' },
        { input: '[1,1]', expected: '1' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[4,3,2,1,4]', expected: '16' },
        { input: '[1,2,1]', expected: '2' },
        { input: '[1,8,6,2,5,4,8,25,7]', expected: '49' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 8,
      title: '3Sum',
      slug: '3sum',
      description: 'Given an integer array nums, return all the triplets [nums[i], nums[j], nums[k]] such that i != j, i != k, and j != k, and nums[i] + nums[j] + nums[k] == 0.\n\nNotice that the solution set must not contain duplicate triplets.',
      difficulty: 'Medium',
      tags: 'Array,Two Pointers,Sorting',
      examples: JSON.stringify([
        { input: 'nums = [-1,0,1,2,-1,-4]', output: '[[-1,-1,2],[-1,0,1]]' },
        { input: 'nums = [0,1,1]', output: '[]' },
        { input: 'nums = [0,0,0]', output: '[[0,0,0]]' }
      ]),
      constraints: '3 <= nums.length <= 3000\n-10^5 <= nums[i] <= 10^5',
      sample_tests: JSON.stringify([
        { input: '[-1,0,1,2,-1,-4]', expected: '[[-1,-1,2],[-1,0,1]]' },
        { input: '[0,1,1]', expected: '[]' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[0,0,0]', expected: '[[0,0,0]]' },
        { input: '[-2,0,1,1,2]', expected: '[[-2,0,2],[-2,1,1]]' },
        { input: '[1,-1,-1,0]', expected: '[[-1,0,1]]' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 9,
      title: 'Trapping Rain Water',
      slug: 'trapping-rain-water',
      description: 'Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.',
      difficulty: 'Hard',
      tags: 'Array,Two Pointers,Dynamic Programming,Stack',
      examples: JSON.stringify([
        { input: 'height = [0,1,0,2,1,0,1,3,2,1,2,1]', output: '6', explanation: 'The above elevation map is represented by array [0,1,0,2,1,0,1,3,2,1,2,1]. In this case, 6 units of rain water are being trapped.' },
        { input: 'height = [4,2,0,3,2,5]', output: '9' }
      ]),
      constraints: 'n == height.length\n1 <= n <= 2 * 10^4\n0 <= height[i] <= 10^5',
      sample_tests: JSON.stringify([
        { input: '[0,1,0,2,1,0,1,3,2,1,2,1]', expected: '6' },
        { input: '[4,2,0,3,2,5]', expected: '9' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[1]', expected: '0' },
        { input: '[2,0,2]', expected: '2' },
        { input: '[3,0,2,0,4]', expected: '7' },
        { input: '[0,1,0,2,1,0,1,3,2,1,2,1]', expected: '6' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 10,
      title: 'Median of Two Sorted Arrays',
      slug: 'median-of-two-sorted-arrays',
      description: 'Given two sorted arrays nums1 and nums2 of size m and n respectively, return the median of the two sorted arrays.\n\nThe overall run time complexity should be O(log (m+n)).',
      difficulty: 'Hard',
      tags: 'Array,Binary Search,Divide and Conquer',
      examples: JSON.stringify([
        { input: 'nums1 = [1,3], nums2 = [2]', output: '2.00000', explanation: 'merged array = [1,2,3] and median is 2.' },
        { input: 'nums1 = [1,2], nums2 = [3,4]', output: '2.50000', explanation: 'merged array = [1,2,3,4] and median is (2 + 3) / 2 = 2.5.' }
      ]),
      constraints: 'nums1.length == m\nnums2.length == n\n0 <= m <= 1000\n0 <= n <= 1000\n1 <= m + n <= 2000\n-10^6 <= nums1[i], nums2[i] <= 10^6',
      sample_tests: JSON.stringify([
        { input: '[1,3]\n[2]', expected: '2' },
        { input: '[1,2]\n[3,4]', expected: '2.5' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '[]\n[1]', expected: '1' },
        { input: '[2]\n[]', expected: '2' },
        { input: '[1,2,3]\n[4,5,6]', expected: '3.5' },
        { input: '[1,3,5]\n[2,4,6]', expected: '3.5' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 11,
      title: 'Palindrome Number',
      slug: 'palindrome-number',
      description: 'Given an integer x, return true if x is a palindrome, and false otherwise.',
      difficulty: 'Easy',
      tags: 'Math',
      examples: JSON.stringify([
        { input: 'x = 121', output: 'true', explanation: '121 reads as 121 from left to right and from right to left.' },
        { input: 'x = -121', output: 'false', explanation: 'From left to right, it reads -121. From right to left, it becomes 121-. Therefore it is not a palindrome.' },
        { input: 'x = 10', output: 'false', explanation: 'Reads 01 from right to left. Therefore it is not a palindrome.' }
      ]),
      constraints: '-2^31 <= x <= 2^31 - 1',
      sample_tests: JSON.stringify([
        { input: '121', expected: 'true' },
        { input: '-121', expected: 'false' }
      ]),
      hidden_tests: JSON.stringify([
        { input: '10', expected: 'false' },
        { input: '12321', expected: 'true' },
        { input: '0', expected: 'true' },
        { input: '1', expected: 'true' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    },
    {
      id: 12,
      title: 'Roman to Integer',
      slug: 'roman-to-integer',
      description: 'Roman numerals are represented by seven different symbols: I, V, X, L, C, D and M.\n\nSymbol       Value\nI             1\nV             5\nX             10\nL             50\nC             100\nD             500\nM             1000\n\nGiven a roman numeral, convert it to an integer.',
      difficulty: 'Easy',
      tags: 'Hash Table,Math,String',
      examples: JSON.stringify([
        { input: 's = "III"', output: '3', explanation: 'III = 3.' },
        { input: 's = "LVIII"', output: '58', explanation: 'L = 50, V= 5, III = 3.' },
        { input: 's = "MCMXCIV"', output: '1994', explanation: 'M = 1000, CM = 900, XC = 90 and IV = 4.' }
      ]),
      constraints: "1 <= s.length <= 15\ns contains only the characters ('I', 'V', 'X', 'L', 'C', 'D', 'M').",
      sample_tests: JSON.stringify([
        { input: 'III', expected: '3' },
        { input: 'LVIII', expected: '58' }
      ]),
      hidden_tests: JSON.stringify([
        { input: 'MCMXCIV', expected: '1994' },
        { input: 'IX', expected: '9' },
        { input: 'XL', expected: '40' },
        { input: 'MMMCMXCIX', expected: '3999' }
      ]),
      time_limit_ms: 1000,
      memory_limit_mb: 256,
      created_at: new Date().toISOString()
    }
  ];

  const existingProblems = db._raw.problems;
  if (existingProblems.length === 0) {
    db._raw.problems = problems;
    db._meta.lastId.problems = 12;
    console.log('12 problems seeded.');
  }

  db._save(db._raw);
  console.log('Seeding complete!');
}

function seedContests() {
  const now = new Date();
  const contests = [
    {
      id: 1,
      title: 'Weekly Sprint #1',
      description: 'A fast-paced 30-minute contest with 3 easy problems. Perfect for warming up!',
      duration_minutes: 30,
      start_time: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(now.getTime() - 90 * 60 * 1000).toISOString(),
      problem_ids: JSON.stringify([1, 2, 3]),
      editorial_content: 'Welcome to Weekly Sprint #1! This contest featured three easy problems focusing on arrays, strings, and basic math.',
      created_at: now.toISOString()
    },
    {
      id: 2,
      title: 'CodeArena Beginner Cup',
      description: 'A 60-minute contest with 4 problems ranging from Easy to Medium. Great for beginners!',
      duration_minutes: 60,
      start_time: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
      end_time: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
      problem_ids: JSON.stringify([4, 5, 6, 7]),
      editorial_content: 'The Beginner Cup focused on fundamental data structures.',
      created_at: now.toISOString()
    },
    {
      id: 3,
      title: 'Algorithm Masters',
      description: 'A challenging 90-minute contest with 5 problems. Test your algorithmic skills!',
      duration_minutes: 90,
      start_time: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      end_time: new Date(now.getTime() + 25.5 * 60 * 60 * 1000).toISOString(),
      problem_ids: JSON.stringify([8, 9, 10, 11, 12]),
      editorial_content: 'Algorithm Masters will cover advanced topics.',
      created_at: now.toISOString()
    }
  ];

  // Always regenerate contests with dynamic dates (remove old static dates)
  db._raw.contests = contests;
  db._meta.lastId.contests = 3;
  console.log('3 contests seeded with dynamic dates.');
  db._save(db._raw);
}

seed();
seedContests();

