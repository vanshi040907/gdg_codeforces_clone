const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');

const REFRESH_DAYS = 7;

// The refresh token is stored in a cookie that JavaScript in the browser cannot read.
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/auth',
  maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
};

// ---------- helper functions ----------

// Access token: a JWT that lives 15 minutes. The client sends it with every request.
function makeAccessToken(user) {
  return jwt.sign({ role: user.role }, process.env.ACCESS_TOKEN_SECRET, {
    subject: String(user.id),
    expiresIn: '15m',
  });
}

// We store only a hash of the refresh token in the database, never the token itself.
function hashToken(token) {
  return crypto.createHmac('sha256', process.env.REFRESH_TOKEN_SECRET).update(token).digest('hex');
}

// Creates a refresh token, saves its hash in the database, sets the cookie,
// and returns a new access token.
async function startSession(user, req, res) {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, hashToken(refreshToken), expiresAt, (req.get('user-agent') || '').slice(0, 255), req.ip]
  );

  res.cookie('refresh_token', refreshToken, cookieOptions);
  return makeAccessToken(user);
}

// ---------- POST /api/auth/register ----------
router.post('/register', async (req, res) => {
  const { username, email, password, full_name } = req.body || {};

  // 1. check the input
  if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'username, email and password are required' });
  }
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3-30 characters: letters, numbers, underscore' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Password must be 8 to 72 characters' });
  }

  // 2. hash the password and save the user (role is always "user" here)
  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, full_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, role, full_name, rating`,
      [username, email.toLowerCase(), passwordHash, full_name || null]
    );
    user = result.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      // 23505 = unique violation: username or email already exists
      return res.status(409).json({ error: 'Username or email is already taken' });
    }
    throw err;
  }

  // 3. log the new user in
  const accessToken = await startSession(user, req, res);
  res.status(201).json({ user, accessToken });
});

// ---------- POST /api/auth/login ----------
router.post('/login', async (req, res) => {
  const { identifier, password } = req.body || {}; // identifier = email OR username

  if (typeof identifier !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'identifier and password are required' });
  }

  const result = await pool.query(
    `SELECT id, username, email, role, full_name, rating, password_hash, is_active
     FROM users
     WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)`,
    [identifier]
  );
  const user = result.rows[0];

  // Same message for "no such user" and "wrong password", so attackers learn nothing.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'This account is disabled' });
  }

  delete user.password_hash; // never send the hash to the client
  const accessToken = await startSession(user, req, res);
  res.json({ user, accessToken });
});

// ---------- POST /api/auth/refresh ----------
// The access token expires after 15 minutes. The frontend calls this to get a new one.
// The browser sends the refresh-token cookie automatically.

router.post('/refresh', async (req, res) => {
  const token = req.cookies.refresh_token;

  if (!token) {
    return res.status(401).json({
      error: 'Please log in again'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT u.id, u.role, u.is_active, t.id AS token_id,
              t.expires_at, t.revoked_at
       FROM refresh_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1
       FOR UPDATE OF t`,
      [hashToken(token)]
    );

    const row = result.rows[0];

    if (!row || row.revoked_at || !row.is_active ||
        new Date(row.expires_at) < new Date()) {
      await client.query('ROLLBACK');

      res.clearCookie('refresh_token', cookieOptions);

      return res.status(401).json({
        error: 'Please log in again'
      });
    }

    // Revoke the old refresh token.
    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE id = $1`,
      [row.token_id]
    );

    // Generate a new refresh token.
    const newRefreshToken = crypto.randomBytes(48).toString('hex');

    const expiresAt = new Date(
      Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000
    );

    // Save only its hash.
    await client.query(
      `INSERT INTO refresh_tokens
       (user_id, token_hash, expires_at, user_agent, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        row.id,
        hashToken(newRefreshToken),
        expiresAt,
        (req.get('user-agent') || '').slice(0, 255),
        req.ip
      ]
    );

    await client.query('COMMIT');

    // Send the new refresh token through an HttpOnly cookie.
    res.cookie('refresh_token', newRefreshToken, cookieOptions);

    return res.json({
      accessToken: makeAccessToken(row)
    });

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('Token refresh failed:', error.message);

    return res.status(500).json({
      error: 'Failed to refresh token'
    });

  } finally {
    client.release();
  }
});


// ---------- POST /api/auth/logout ----------
// Marks the refresh token as revoked, so it can never be used again.
router.post('/logout', async (req, res) => {
  const token = req.cookies.refresh_token;
  if (token) {
    await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [hashToken(token)]);
  }
  res.clearCookie('refresh_token', cookieOptions);
  res.json({ message: 'Logged out' });
});

module.exports = router;