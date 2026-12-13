const { request, app, sequelize, resetDb } = require('./setup');
const { User } = require('../src/models');

beforeEach(resetDb);
afterAll(() => sequelize.close());

describe('Authentication', () => {
  test('register creates a member, hashes the password, and returns a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'New', email: 'new@test.local', password: 'Password123!', role: 'captain' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('member'); // can't make yourself a captain
    expect(res.body.user.password).toBeUndefined();

    const stored = await User.scope('withPassword').findOne({ where: { email: 'new@test.local' } });
    expect(stored.password).not.toBe('Password123!');
  });

  test('register rejects missing fields and short passwords with 400', async () => {
    expect((await request(app).post('/api/auth/register').send({ email: 'x@test.local' })).status).toBe(400);
    const short = await request(app).post('/api/auth/register').send({ name: 'X', email: 'x@test.local', password: '123' });
    expect(short.status).toBe(400);
  });

  test('register rejects a duplicate email with 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email: 'alice@test.local', password: 'Password123!' });
    expect(res.status).toBe(409);
  });

  test('login returns a token for correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alice@test.local', password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('login gives the same 401 for a wrong password or unknown email', async () => {
    const wrongPw = await request(app).post('/api/auth/login').send({ email: 'alice@test.local', password: 'nope-nope' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@test.local', password: 'nope-nope' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error).toBe(noUser.body.error);
  });

  test('protected routes return 401 without a valid token', async () => {
    expect((await request(app).get('/api/incidents')).status).toBe(401);
    const bad = await request(app).get('/api/incidents').set('Authorization', 'Bearer not-a-real-token');
    expect(bad.status).toBe(401);
  });
});
