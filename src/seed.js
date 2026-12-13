// Resets the database and loads sample data: one captain, two members, a few machines.
require('dotenv').config();
const { sequelize, User, Asset, Vulnerability, Incident } = require('./models');

async function seed() {
  await sequelize.sync({ force: true });

  const captain = await User.create({ name: 'Casey Captain', email: 'captain@blueteam.local', password: 'Password123!', role: 'captain' });
  const alex = await User.create({ name: 'Alex Member', email: 'alex@blueteam.local', password: 'Password123!' });
  const sam = await User.create({ name: 'Sam Member', email: 'sam@blueteam.local', password: 'Password123!' });

  const web = await Asset.create({ hostname: 'web01', ipAddress: '10.0.0.10', operatingSystem: 'Ubuntu 22.04', services: 'SSH, HTTP', priority: 'critical' });
  const dc = await Asset.create({ hostname: 'dc01', ipAddress: '10.0.0.5', operatingSystem: 'Windows Server 2019', services: 'AD, DNS, SMB', priority: 'critical' });
  const mail = await Asset.create({ hostname: 'mail01', ipAddress: '10.0.0.20', operatingSystem: 'Debian 12', services: 'SMTP, IMAP', priority: 'high' });

  await Vulnerability.bulkCreate([
    { assetId: web.id, title: 'Default admin password on CMS', severity: 'critical', assignedTo: alex.id },
    { assetId: web.id, title: 'SSH allows root login', severity: 'high', assignedTo: alex.id },
    { assetId: dc.id, title: 'SMBv1 enabled', severity: 'critical', assignedTo: sam.id },
    { assetId: mail.id, title: 'Open relay', severity: 'medium', assignedTo: sam.id, status: 'patched' },
  ]);

  await Incident.bulkCreate([
    { assetId: web.id, reportedBy: alex.id, type: 'defacement', description: 'Homepage replaced with red team banner' },
    { assetId: dc.id, reportedBy: sam.id, type: 'brute force', description: 'Hundreds of failed logins for Administrator', status: 'contained' },
  ]);

  console.log('Seeded. Log in as captain@blueteam.local, alex@blueteam.local, or sam@blueteam.local (password: Password123!)');
  await sequelize.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
