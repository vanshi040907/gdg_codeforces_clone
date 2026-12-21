const router = require('express').Router();
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

// Profile + statistics in one query.
async function getProfile(id) {
  const result = await pool.query(
    `SELECT u.id, u.username, u.email, u.role, u.full_name, u.bio, u.country, u.avatar_url,
            u.rating, u.created_at,
            (SELECT COUNT(*)::int FROM user_problem_stats s WHERE s.user_id = u.id AND s.solved) AS solved_count,
            (SELECT COUNT(*)::int FROM submissions x WHERE x.user_id = u.id) AS total_submissions,
            (SELECT COUNT(*)::int FROM submissions x WHERE x.user_id = u.id AND x.verdict = 'AC') AS accepted_submissions
     FROM users u
     WHERE u.id = $1 AND u.is_active`,
    [id]
  );
  return result.rows[0]; // undefined if not found
}

// ---------- GET /api/users/me ---------- (logged-in user's own profile)
router.get('/me', authenticate, async (req, res) => {
  const user = await getProfile(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// ---------- PATCH /api/users/me ---------- (edit own profile)
// Only these fields can be changed, with their maximum lengths.
const EDITABLE = { full_name: 100, bio: 500, country: 60, avatar_url: 500 };

router.patch('/me', authenticate, async (req, res) => {
  const body = req.body || {};
  const fields = Object.keys(EDITABLE).filter((name) => name in body);

  if (fields.length === 0) {
    return res.status(400).json({ error: 'Send at least one of: ' + Object.keys(EDITABLE).join(', ') });
  }
  for (const name of fields) {
    const value = body[name];
    if (value !== null && (typeof value !== 'string' || value.length > EDITABLE[name])) {
      return res.status(400).json({ error: `${name} must be text up to ${EDITABLE[name]} characters` });
    }
  }

  // builds:  full_name = $2, bio = $3 ...   ($1 is the user id)
  const setClause = fields.map((name, i) => `${name} = $${i + 2}`).join(', ');
  await pool.query(`UPDATE users SET ${setClause} WHERE id = $1`, [req.user.id, ...fields.map((n) => body[n])]);

  res.json(await getProfile(req.user.id));
});

// ---------- GET /api/users/:id ---------- (public profile, no email)
router.get('/:id', async (req, res) => {
  if (!/^\d{1,15}$/.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid user id' });
  }
  const user = await getProfile(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found' });

  delete user.email; // email is private
  res.json(user);
});

module.exports = router;