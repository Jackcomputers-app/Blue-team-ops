const { request, app, sequelize, resetDb, auth } = require('./setup');
const { Asset, Vulnerability, Incident } = require('../src/models');

let ctx;
beforeEach(async () => { ctx = await resetDb(); });
afterAll(() => sequelize.close());

describe('Pagination', () => {
  beforeEach(async () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({
      assetId: ctx.asset.id,
      title: `vuln ${i}`,
      severity: i === 24 ? 'critical' : 'low',
    }));
    await Vulnerability.bulkCreate(rows);
  });

  test('defaults to page 1 with 20 items and reports totals', async () => {
    const res = await request(app).get('/api/vulnerabilities').set(auth(ctx.tokens.alice));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(20);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 25, totalPages: 2 });
    expect(res.body.data[0].severity).toBe('critical'); // sorted in the database, before paging
  });

  test('page and limit select a slice', async () => {
    const res = await request(app).get('/api/vulnerabilities?page=3&limit=10').set(auth(ctx.tokens.alice));
    expect(res.body.data).toHaveLength(5);
    expect(res.body.pagination.page).toBe(3);
  });

  test('invalid page or limit returns 400', async () => {
    for (const q of ['page=0', 'page=abc', 'limit=0', 'limit=101']) {
      const res = await request(app).get(`/api/vulnerabilities?${q}`).set(auth(ctx.tokens.alice));
      expect(res.status).toBe(400);
    }
  });
});

describe('Search and filters', () => {
  test('assets can be searched by hostname or IP and filtered by priority', async () => {
    await Asset.bulkCreate([
      { hostname: 'dc01', ipAddress: '10.0.0.5', priority: 'critical' },
      { hostname: 'printer', ipAddress: '10.0.9.9', priority: 'low' },
    ]);
    const byName = await request(app).get('/api/assets?search=DC').set(auth(ctx.tokens.alice));
    expect(byName.body.data.map((a) => a.hostname)).toEqual(['dc01']);

    const byIp = await request(app).get('/api/assets?search=10.0.9').set(auth(ctx.tokens.alice));
    expect(byIp.body.data.map((a) => a.hostname)).toEqual(['printer']);

    const crit = await request(app).get('/api/assets?priority=critical').set(auth(ctx.tokens.alice));
    expect(crit.body.data.map((a) => a.hostname)).toEqual(['dc01', 'web01']);

    expect((await request(app).get('/api/assets?priority=urgent').set(auth(ctx.tokens.alice))).status).toBe(400);
  });

  test('vulnerabilities can be searched by title and filtered to my assignments', async () => {
    await Vulnerability.bulkCreate([
      { assetId: ctx.asset.id, title: 'SSH root login', severity: 'high', assignedTo: ctx.alice.id },
      { assetId: ctx.asset.id, title: 'Open SMB share', severity: 'high', assignedTo: ctx.bob.id },
    ]);
    const search = await request(app).get('/api/vulnerabilities?search=ssh').set(auth(ctx.tokens.alice));
    expect(search.body.data.map((v) => v.title)).toEqual(['SSH root login']);

    const mine = await request(app).get('/api/vulnerabilities?assignedTo=me').set(auth(ctx.tokens.bob));
    expect(mine.body.data.map((v) => v.title)).toEqual(['Open SMB share']);
  });

  test('incidents can be filtered by reporter and searched', async () => {
    await Incident.bulkCreate([
      { assetId: ctx.asset.id, reportedBy: ctx.alice.id, type: 'brute force' },
      { assetId: ctx.asset.id, reportedBy: ctx.bob.id, type: 'defacement' },
    ]);
    const mine = await request(app).get('/api/incidents?reportedBy=me').set(auth(ctx.tokens.alice));
    expect(mine.body.data.map((i) => i.type)).toEqual(['brute force']);

    const search = await request(app).get('/api/incidents?search=deface').set(auth(ctx.tokens.alice));
    expect(search.body.data.map((i) => i.type)).toEqual(['defacement']);
  });

  test('non-numeric ids return 400 in filters and 404 in paths, never 500', async () => {
    expect((await request(app).get('/api/vulnerabilities?assetId=abc').set(auth(ctx.tokens.alice))).status).toBe(400);
    expect((await request(app).get('/api/incidents/abc').set(auth(ctx.tokens.alice))).status).toBe(404);
    const body = await request(app)
      .post('/api/incidents')
      .set(auth(ctx.tokens.alice))
      .send({ assetId: 'abc', type: 'x' });
    expect(body.status).toBe(400);
  });
});

describe('Relationship endpoints', () => {
  test('GET /api/assets/:id/incidents lists incidents for that machine only', async () => {
    const other = await Asset.create({ hostname: 'mail01', ipAddress: '10.0.0.20' });
    await Incident.bulkCreate([
      { assetId: ctx.asset.id, reportedBy: ctx.alice.id, type: 'defacement' },
      { assetId: other.id, reportedBy: ctx.alice.id, type: 'spam relay' },
    ]);
    const res = await request(app).get(`/api/assets/${ctx.asset.id}/incidents`).set(auth(ctx.tokens.bob));
    expect(res.status).toBe(200);
    expect(res.body.map((i) => i.type)).toEqual(['defacement']);
    expect(res.body[0].reporter.name).toBe('Alice');

    expect((await request(app).get('/api/assets/9999/incidents').set(auth(ctx.tokens.bob))).status).toBe(404);
  });

  test('GET /api/users/:id includes assigned vulnerabilities and hides the password', async () => {
    await Vulnerability.create({ assetId: ctx.asset.id, title: 'SMBv1', severity: 'critical', assignedTo: ctx.alice.id });
    const res = await request(app).get(`/api/users/${ctx.alice.id}`).set(auth(ctx.tokens.bob));
    expect(res.status).toBe(200);
    expect(res.body.password).toBeUndefined();
    expect(res.body.assignedVulnerabilities.map((v) => v.title)).toEqual(['SMBv1']);
    expect((await request(app).get('/api/users/9999').set(auth(ctx.tokens.bob))).status).toBe(404);
  });

  test('GET /api/stats summarizes the team and the caller', async () => {
    await Vulnerability.bulkCreate([
      { assetId: ctx.asset.id, title: 'a', severity: 'critical', assignedTo: ctx.alice.id },
      { assetId: ctx.asset.id, title: 'b', severity: 'high', assignedTo: ctx.alice.id, status: 'patched' },
      { assetId: ctx.asset.id, title: 'c', severity: 'low', assignedTo: ctx.bob.id },
    ]);
    await Incident.create({ assetId: ctx.asset.id, reportedBy: ctx.alice.id, type: 'brute force' });

    const res = await request(app).get('/api/stats').set(auth(ctx.tokens.alice));
    expect(res.status).toBe(200);
    expect(res.body.assets.total).toBe(1);
    expect(res.body.vulnerabilities.byStatus).toEqual({ open: 2, patched: 1, accepted: 0 });
    expect(res.body.vulnerabilities.openBySeverity).toEqual({ low: 1, medium: 0, high: 0, critical: 1 });
    expect(res.body.incidents.byStatus.open).toBe(1);
    expect(res.body.me).toEqual({ openVulnerabilitiesAssigned: 1, incidentsReported: 1 });

    expect((await request(app).get('/api/stats')).status).toBe(401);
  });
});

describe('More authorization edge cases', () => {
  test('a member cannot delete an incident, even one they reported', async () => {
    const inc = await Incident.create({ assetId: ctx.asset.id, reportedBy: ctx.alice.id, type: 'x' });
    expect((await request(app).delete(`/api/incidents/${inc.id}`).set(auth(ctx.tokens.alice))).status).toBe(403);
    expect((await request(app).delete(`/api/incidents/${inc.id}`).set(auth(ctx.tokens.captain))).status).toBe(204);
  });

  test('a demoted captain loses captain access immediately', async () => {
    await ctx.captain.update({ role: 'member' });
    const res = await request(app)
      .post('/api/assets')
      .set(auth(ctx.tokens.captain))
      .send({ hostname: 'db01', ipAddress: '10.0.0.30' });
    expect(res.status).toBe(403);
  });

  test('an invalid role on PATCH /api/users/:id/role returns 400', async () => {
    const res = await request(app)
      .patch(`/api/users/${ctx.alice.id}/role`)
      .set(auth(ctx.tokens.captain))
      .send({ role: 'admin' });
    expect(res.status).toBe(400);
  });

  test('unknown routes return 404 JSON', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/);
  });
});
