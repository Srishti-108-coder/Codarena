const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data', 'db.json');

// Default database structure
const defaultDb = {
  users: [],
  problems: [],
  submissions: [],
  discussions: [],
  notes: [],
  contests: [],
  contest_participants: [],
  contest_submissions: [],
  _meta: { lastId: { users: 0, problems: 0, submissions: 0, discussions: 0, notes: 0, contests: 0, contest_participants: 0, contest_submissions: 0 } }
};

function loadDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const rawData = fs.readFileSync(DB_PATH, 'utf8');
      const data = JSON.parse(rawData);
      
      // Validate problems JSON fields
      if (data.problems) {
        data.problems.forEach((problem, idx) => {
          const fields = ['examples', 'sample_tests', 'hidden_tests'];
          fields.forEach(field => {
            if (problem[field] && typeof problem[field] !== 'string') {
              console.warn(`⚠️ Invalid ${field} in problem ${problem.slug || idx}:`, typeof problem[field]);
              problem[field] = JSON.stringify([]);
            }
          });
        });
      }
      return data;
    }
  } catch (e) {
    console.error('Error loading DB:', e.message);
  }
  return JSON.parse(JSON.stringify(defaultDb));
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

let db = loadDb();

// Ensure all tables exist
for (const key of Object.keys(defaultDb)) {
  if (!db[key]) db[key] = defaultDb[key];
}
if (!db._meta) db._meta = defaultDb._meta;

function getNextId(table) {
  db._meta.lastId[table] = (db._meta.lastId[table] || 0) + 1;
  return db._meta.lastId[table];
}

// Query builder mimicking better-sqlite3 API
const dbWrapper = {
  prepare(sql) {
    return {
      run(...params) {
        const match = sql.match(/INSERT\s+INTO\s+(\w+)/i);
        if (match) {
          const table = match[1];
          const keys = sql.match(/\(([^)]+)\)/)[1].split(',').map(k => k.trim());
          const obj = {};
          keys.forEach((k, i) => {
            obj[k] = params[i];
          });
          if (!obj.id) obj.id = getNextId(table);
          if (!obj.created_at) obj.created_at = new Date().toISOString();
          db[table].push(obj);
          saveDb(db);
          return { lastInsertRowid: obj.id, changes: 1 };
        }

        const updateMatch = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+)\s+WHERE\s+(.+)/i);
        if (updateMatch) {
          const table = updateMatch[1];
          const setClause = updateMatch[2];
          const whereClause = updateMatch[3];
          
          // Simple WHERE id = ? parser
          const whereIdMatch = whereClause.match(/id\s*=\s*\?/i);
          if (whereIdMatch) {
            const id = params[params.length - 1];
            const item = db[table].find(r => r.id === id);
            if (item) {
              // Parse SET clause
              const sets = setClause.split(',').map(s => s.trim());
              sets.forEach((set, i) => {
                const [key] = set.split('=');
                item[key.trim()] = params[i];
              });
              saveDb(db);
              return { changes: 1 };
            }
          }
          return { changes: 0 };
        }

        const deleteMatch = sql.match(/DELETE\s+FROM\s+(\w+)\s+WHERE\s+id\s*=\s*\?/i);
        if (deleteMatch) {
          const table = deleteMatch[1];
          const id = params[0];
          const idx = db[table].findIndex(r => r.id === id);
          if (idx !== -1) {
            db[table].splice(idx, 1);
            saveDb(db);
            return { changes: 1 };
          }
          return { changes: 0 };
        }

        return { changes: 0 };
      },

      get(...params) {
        // SELECT * FROM table WHERE id = ?
        const fromMatch = sql.match(/FROM\s+(\w+)/i);
        if (!fromMatch) return null;
        const table = fromMatch[1];

        const whereMatch = sql.match(/WHERE\s+(.+)/i);
        if (whereMatch) {
          const whereClause = whereMatch[1];
          // Handle simple AND conditions
          const conditions = whereClause.split(/\s+AND\s+/i);
          
          return db[table].find(row => {
            return conditions.every(cond => {
              const parts = cond.trim().split(/\s*=\s*\?/);
              if (parts.length === 2) {
                const key = parts[0].trim();
                const paramIdx = conditions.indexOf(cond);
                return row[key] === params[paramIdx];
              }
              return true;
            });
          }) || null;
        }

        return db[table][0] || null;
      },

      all(...params) {
        const fromMatch = sql.match(/FROM\s+(\w+)/i);
        if (!fromMatch) return [];
        const table = fromMatch[1];
        let results = [...db[table]];

        const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/i);
        if (whereMatch) {
          const whereClause = whereMatch[1].trim();
          
          // Handle LIKE
          const likeMatch = whereClause.match(/(\w+)\s+LIKE\s+\?/i);
          if (likeMatch) {
            const key = likeMatch[1];
            const pattern = params[0].replace(/%/g, '');
            results = results.filter(r => r[key] && r[key].includes(pattern));
            params = params.slice(1);
          }

          // Handle simple equality
          const eqMatch = whereClause.match(/(\w+)\s*=\s*\?/);
          if (eqMatch && !likeMatch) {
            const key = eqMatch[1];
            results = results.filter(r => r[key] === params[0]);
          }
        }

        // Handle ORDER BY
        const orderMatch = sql.match(/ORDER\s+BY\s+(\w+)/i);
        if (orderMatch) {
          const key = orderMatch[1];
          results.sort((a, b) => {
            if (typeof a[key] === 'number') return b[key] - a[key];
            return String(b[key]).localeCompare(String(a[key]));
          });
        }

        // Handle LIMIT and OFFSET
        const limitMatch = sql.match(/LIMIT\s+(\d+)/i);
        const offsetMatch = sql.match(/OFFSET\s+(\d+)/i);
        if (limitMatch) {
          const limit = parseInt(limitMatch[1]);
          const offset = offsetMatch ? parseInt(offsetMatch[1]) : 0;
          results = results.slice(offset, offset + limit);
        }

        return results;
      }
    };
  },

  exec(sql) {
    // For CREATE TABLE / schema init - no-op for JSON db
    // Ensure tables exist
    const tableMatch = sql.match(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(\w+)/i);
    if (tableMatch) {
      const table = tableMatch[1];
      if (!db[table]) {
        db[table] = [];
        saveDb(db);
      }
    }
  },

  // Raw access for seed.js and routes
  _raw: db,
  _meta: db._meta,
  _save: saveDb,
  _load: loadDb
};

module.exports = dbWrapper;

