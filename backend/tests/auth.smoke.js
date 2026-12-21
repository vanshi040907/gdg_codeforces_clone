// Quick automatic test for authentication.
// 1) start the API (npm run dev)   2) in another terminal: npm run test:auth
const BASE = process.env.API_URL || 'http://localhost:5000';
let passed = 0;
let failed = 0;

function check(name, ok) {
  if (ok) { passed++; console.log('  PASS  ' + name); }
  else { failed++; console.log('  FAIL  ' + name); }
}

// small helper to call the API; returns { status, body, cookie }
async function call(method, path, { body, token, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith('refresh_token='));
  return {
    status: res.status,
    body: await res.json().catch(() => ({})),
    cookie: setCookie ? setCookie.split(';')[0] : null, // "refresh_token=value"
    httpOnly: setCookie ? /httponly/i.test(setCookie) : false,
  };
}

(async () => {
  const id = Math.random().toString(36).slice(2, 8);
  const user = { username: 'test_' + id, email: `test_${id}@example.com`, password: 'Secret123' };

  console.log('Health');
  let r = await call('GET', '/api/health');
  check('health check ok', r.status === 200 && r.body.database === 'up');

  console.log('Register');
  r = await call('POST', '/api/auth/register', { body: user });
  check('register returns 201 and an access token', r.status === 201 && !!r.body.accessToken);
  check('password hash is never returned', !JSON.stringify(r.body).includes('password'));
  check('refresh cookie is httpOnly', r.httpOnly);
  r = await call('POST', '/api/auth/register', { body: user });
  check('same user again returns 409', r.status === 409);
  r = await call('POST', '/api/auth/register', { body: { ...user, username: 'x', password: '123' } });
  check('bad input returns 400', r.status === 400);
  r = await call('POST', '/api/auth/register', { body: { username: 'hack_' + id, email: `h_${id}@example.com`, password: 'Secret123', role: 'admin' } });
  check('cannot make yourself admin', r.status === 201 && r.body.user.role === 'user');

  console.log('Login');
  r = await call('POST', '/api/auth/login', { body: { identifier: user.email, password: 'wrongpass1' } });
  check('wrong password returns 401', r.status === 401);
  r = await call('POST', '/api/auth/login', { body: { identifier: user.username.toUpperCase(), password: user.password } });
  check('login with username works', r.status === 200 && !!r.body.accessToken);
  const token = r.body.accessToken;
  const cookie = r.cookie;

  console.log('Profile');
  r = await call('GET', '/api/users/me');
  check('/me without token returns 401', r.status === 401);
  r = await call('GET', '/api/users/me', { token: 'not.a.token' });
  check('/me with bad token returns 401', r.status === 401);
  r = await call('GET', '/api/users/me', { token });
  check('/me with token returns the user', r.status === 200 && r.body.username === user.username);
  const myId = r.body.id;
  r = await call('PATCH', '/api/users/me', { token, body: { bio: 'hello', country: 'India' } });
  check('edit profile works', r.status === 200 && r.body.bio === 'hello');
  r = await call('PATCH', '/api/users/me', { token, body: { rating: 9999 } });
  check('cannot edit rating', r.status === 400);
  r = await call('GET', '/api/users/' + myId);
  check('public profile hides email', r.status === 200 && r.body.email === undefined);
  r = await call('GET', '/api/users/abc');
  check('bad id returns 400', r.status === 400);
  r = await call('GET', '/api/users/99999999');
  check('unknown user returns 404', r.status === 404);

  console.log('Refresh and logout');
  r = await call('POST', '/api/auth/refresh');
  check('refresh without cookie returns 401', r.status === 401);
  r = await call('POST', '/api/auth/refresh', { cookie });
  check('refresh gives a new access token', r.status === 200 && !!r.body.accessToken);
  r = await call('POST', '/api/auth/logout', { cookie });
  check('logout works', r.status === 200);
  r = await call('POST', '/api/auth/refresh', { cookie });
  check('refresh after logout returns 401', r.status === 401);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });