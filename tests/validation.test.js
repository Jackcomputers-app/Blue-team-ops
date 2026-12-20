const { request, app, sequelize, resetDb, auth } = require('./setup');
const { Vulnerability } = require('../src/models');

let ctx;
beforeEach(async () => { ctx = await resetDb(); });
afterAll(() => sequelize.close());

describe('Validation and errors', () => {
  test('a badly formatted IP address returns 400', async () => {
    const res = await request(app)
      .post('/api/assets')
      .set(auth(ctx.tokens.captain))
      .send({ hostname: 'bad', ipAddress: '999.1.1' });
    expect(res.status).toBe(400);
    expect(res.body.details.join(' ')).toMatch(/ipAddress/);
  });

  test('an unknown severity returns 400 on create and on filter', async () => {
    const create = await request(app)
      .post('/api/vulnerabilities')
      .set(auth(ctx.tokens.alice))
      .send({ assetId: ctx.asset.id, title: 'x', severity: 'apocalyptic' });
    expect(create.status).toBe(400);

    const filter = await request(app).get('/api/vulnerabilities?severity=apocalyptic').set(auth(ctx.tokens.alice));
    expect(filter.status).toBe(400);
  });

  test('a missing or unknown assetId returns 400', async () => {
    const missing = await request(app)
      .post('/api/incidents')
      .set(auth(ctx.tokens.alice))
      .send({ type: 'brute force' });
    expect(missing.status).toBe(400);

    const unknown = await request(app)
      .post('/api/incidents')
      .set(auth(ctx.tokens.alice))
      .send({ assetId: 9999, type: 'brute force' });
    expect(unknown.status).toBe(400);
  });

  test('records that do not exist return 404', async () => {
    expect((await request(app).get('/api/assets/9999').set(auth(ctx.tokens.alice))).status).toBe(404);
    expect((await request(app).get('/api/vulnerabilities/9999').set(auth(ctx.tokens.alice))).status).toBe(404);
  });

  test('invalid JSON returns 400 without leaking internals', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });
});

describe('Filtering', () => {
  test('critical open vulnerabilities filter, sorted most severe first', async () => {
    await Vulnerability.bulkCreate([
      { assetId: ctx.asset.id, title: 'low one', severity: 'low' },
      { assetId: ctx.asset.id, title: 'crit open', severity: 'critical' },
      { assetId: ctx.asset.id, title: 'crit patched', severity: 'critical', status: 'patched' },
      { assetId: ctx.asset.id, title: 'high one', severity: 'high' },
    ]);

    const filtered = await request(app)
      .get('/api/vulnerabilities?severity=critical&status=open')
      .set(auth(ctx.tokens.alice));
    expect(filtered.body.data.map((v) => v.title)).toEqual(['crit open']);

    const all = await request(app).get('/api/vulnerabilities').set(auth(ctx.tokens.alice));
    expect(all.body.data.map((v) => v.severity)).toEqual(['critical', 'critical', 'high', 'low']);
  });

  test('GET /api/assets/:id/vulnerabilities returns only open items for that machine', async () => {
    await Vulnerability.bulkCreate([
      { assetId: ctx.asset.id, title: 'open', severity: 'high' },
      { assetId: ctx.asset.id, title: 'done', severity: 'high', status: 'patched' },
    ]);
    const res = await request(app).get(`/api/assets/${ctx.asset.id}/vulnerabilities`).set(auth(ctx.tokens.alice));
    expect(res.body.map((v) => v.title)).toEqual(['open']);
  });
});
