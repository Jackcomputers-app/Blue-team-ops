const { Asset, Vulnerability, Incident } = require('../models');

// Turns [{ key: 'open', count: 3 }, ...] into { open: 3, ... }, with 0 for anything missing.
async function countBy(Model, field, keys, where = {}) {
  const rows = await Model.count({ where, group: [field] });
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) out[row[field]] = Number(row.count);
  return out;
}

// GET /api/stats  -> a scoreboard for the whole team plus the caller's own open work
async function summary(req, res) {
  const [assets, vulnsByStatus, openBySeverity, incidentsByStatus, myOpenVulns, myIncidents] = await Promise.all([
    countBy(Asset, 'priority', Asset.PRIORITIES),
    countBy(Vulnerability, 'status', Vulnerability.STATUSES),
    countBy(Vulnerability, 'severity', Vulnerability.SEVERITIES, { status: 'open' }),
    countBy(Incident, 'status', Incident.STATUSES),
    Vulnerability.count({ where: { assignedTo: req.user.id, status: 'open' } }),
    Incident.count({ where: { reportedBy: req.user.id } }),
  ]);

  const total = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

  res.json({
    assets: { total: total(assets), byPriority: assets },
    vulnerabilities: { total: total(vulnsByStatus), byStatus: vulnsByStatus, openBySeverity },
    incidents: { total: total(incidentsByStatus), byStatus: incidentsByStatus },
    me: { openVulnerabilitiesAssigned: myOpenVulns, incidentsReported: myIncidents },
  });
}

module.exports = { summary };
