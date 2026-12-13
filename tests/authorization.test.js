const { request, app, sequelize, resetDb, auth } = require('./setup');
const { Vulnerability, Incident } = require('../src/models');

let ctx;
beforeEach(async () => { ctx = await resetDb(); });
afterAll(() => sequelize.close());

describe('Asset permissions', () => {
  test('a member can view assets but cannot create one (403)', async () => {
    expect((await request(app).get('/api/assets').set(auth(ctx.tokens.alice))).status).toBe(200);
    const res = await request(app)
      .post('/api/assets')
      .set(auth(ctx.tokens.alice))
      .send({ hostname: 'db01', ipAddress: '10.0.0.30' });
    expect(res.status).toBe(403);
  });

  test('a captain can create, update, and delete assets', async () => {
    const created = await request(app)
      .post('/api/assets')
      .set(auth(ctx.tokens.captain))
      .send({ hostname: 'db01', ipAddress: '10.0.0.30', priority: 'high' });
    expect(created.status).toBe(201);

    const updated = await request(app)
      .put(`/api/assets/${created.body.id}`)
      .set(auth(ctx.tokens.captain))
      .send({ priority: 'critical' });
    expect(updated.body.priority).toBe('critical');

    expect((await request(app).delete(`/api/assets/${created.body.id}`).set(auth(ctx.tokens.captain))).status).toBe(204);
  });
});

describe('Vulnerability ownership', () => {
  let vuln;
  beforeEach(async () => {
    vuln = await Vulnerability.create({ assetId: ctx.asset.id, title: 'SMBv1', severity: 'critical', assignedTo: ctx.alice.id });
  });

  test('the assigned member can update it', async () => {
    const res = await request(app)
      .put(`/api/vulnerabilities/${vuln.id}`)
      .set(auth(ctx.tokens.alice))
      .send({ status: 'patched' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('patched');
  });

  test('another member cannot update it (403)', async () => {
    const res = await request(app)
      .put(`/api/vulnerabilities/${vuln.id}`)
      .set(auth(ctx.tokens.bob))
      .send({ status: 'patched' });
    expect(res.status).toBe(403);
  });

  test('a member cannot reassign their own vulnerability (403)', async () => {
    const res = await request(app)
      .put(`/api/vulnerabilities/${vuln.id}`)
      .set(auth(ctx.tokens.alice))
      .send({ assignedTo: ctx.bob.id });
    expect(res.status).toBe(403);
  });

  test('a captain can reassign it', async () => {
    const res = await request(app)
      .put(`/api/vulnerabilities/${vuln.id}`)
      .set(auth(ctx.tokens.captain))
      .send({ assignedTo: ctx.bob.id });
    expect(res.status).toBe(200);
    expect(res.body.assignedTo).toBe(ctx.bob.id);
  });

  test('only a captain can delete it', async () => {
    expect((await request(app).delete(`/api/vulnerabilities/${vuln.id}`).set(auth(ctx.tokens.alice))).status).toBe(403);
    expect((await request(app).delete(`/api/vulnerabilities/${vuln.id}`).set(auth(ctx.tokens.captain))).status).toBe(204);
  });

  test('a vulnerability logged by a member is assigned to that member', async () => {
    const res = await request(app)
      .post('/api/vulnerabilities')
      .set(auth(ctx.tokens.bob))
      .send({ assetId: ctx.asset.id, title: 'Weak SSH ciphers', severity: 'medium', assignedTo: ctx.alice.id });
    expect(res.status).toBe(201);
    expect(res.body.assignedTo).toBe(ctx.bob.id);
  });
});

describe('Incident ownership', () => {
  test('reportedBy comes from the token, and only the reporter or a captain can edit', async () => {
    const created = await request(app)
      .post('/api/incidents')
      .set(auth(ctx.tokens.alice))
      .send({ assetId: ctx.asset.id, type: 'defacement', reportedBy: ctx.bob.id });
    expect(created.status).toBe(201);
    expect(created.body.reportedBy).toBe(ctx.alice.id);

    const url = `/api/incidents/${created.body.id}`;
    expect((await request(app).put(url).set(auth(ctx.tokens.bob)).send({ status: 'contained' })).status).toBe(403);
    expect((await request(app).put(url).set(auth(ctx.tokens.alice)).send({ status: 'contained' })).status).toBe(200);
    expect((await request(app).put(url).set(auth(ctx.tokens.captain)).send({ status: 'resolved' })).status).toBe(200);

    const stored = await Incident.findByPk(created.body.id);
    expect(stored.status).toBe('resolved');
  });
});

describe('User roles', () => {
  test('a member cannot promote themselves, a captain can promote others', async () => {
    const self = await request(app)
      .patch(`/api/users/${ctx.alice.id}/role`)
      .set(auth(ctx.tokens.alice))
      .send({ role: 'captain' });
    expect(self.status).toBe(403);

    const byCaptain = await request(app)
      .patch(`/api/users/${ctx.alice.id}/role`)
      .set(auth(ctx.tokens.captain))
      .send({ role: 'captain' });
    expect(byCaptain.status).toBe(200);
    expect(byCaptain.body.role).toBe('captain');
  });
});
