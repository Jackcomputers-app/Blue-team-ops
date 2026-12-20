const { request, app, sequelize, resetDb, auth } = require('./setup');

beforeEach(resetDb);
afterAll(() => sequelize.close());

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  return res.body.token;
}

describe('Logout and token validation', () => {
  test('GET /api/auth/me returns the logged-in user without the password', async () => {
    const token = await login('alice@test.local');
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('alice@test.local');
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.tokenVersion).toBeUndefined();
  });

  test('after logout the same token is rejected with 401', async () => {
    const token = await login('alice@test.local');
    const out = await request(app).post('/api/auth/logout').set(auth(token));
    expect(out.status).toBe(200);

    const after = await request(app).get('/api/auth/me').set(auth(token));
    expect(after.status).toBe(401);
  });

  test('logout ends every session for that user, and logging in again works', async () => {
    const first = await login('alice@test.local');
    const second = await login('alice@test.local');
    await request(app).post('/api/auth/logout').set(auth(first));
    expect((await request(app).get('/api/auth/me').set(auth(second))).status).toBe(401);

    const fresh = await login('alice@test.local');
    expect((await request(app).get('/api/auth/me').set(auth(fresh))).status).toBe(200);
  });

  test("one user's logout does not affect another user", async () => {
    const alice = await login('alice@test.local');
    const bob = await login('bob@test.local');
    await request(app).post('/api/auth/logout').set(auth(alice));
    expect((await request(app).get('/api/auth/me').set(auth(bob))).status).toBe(200);
  });

  test('logout without a token returns 401', async () => {
    expect((await request(app).post('/api/auth/logout')).status).toBe(401);
  });

  test('a token signed with the wrong secret is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const forged = jwt.sign({ id: 1, role: 'captain', tv: 0 }, 'not-the-real-secret');
    expect((await request(app).get('/api/assets').set(auth(forged))).status).toBe(401);
  });

  test('an expired token is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const expired = jwt.sign({ id: 1, role: 'captain', tv: 0, exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
    expect((await request(app).get('/api/assets').set(auth(expired))).status).toBe(401);
  });
});
