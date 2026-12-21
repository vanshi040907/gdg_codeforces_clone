const jwt = require('jsonwebtoken');

// Put this before any route that needs a logged-in user.
// It reads the token from the header "Authorization: Bearer <token>"
// and sets req.user = { id, role } if the token is valid.
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Please log in first' });
  }

  try {
    const payload = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' }); // frontend should call /refresh
    }
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Use after authenticate:  router.post('/problems', authenticate, requireRole('admin'), handler)
function requireRole(role) {
  return (req, res, next) => {
    if (req.user && req.user.role === role) return next();
    res.status(403).json({ error: 'You are not allowed to do this' });
  };
}

module.exports = { authenticate, requireRole };