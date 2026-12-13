const sequelize = require('../config/database');
const User = require('./User');
const Asset = require('./Asset');
const Vulnerability = require('./Vulnerability');
const Incident = require('./Incident');

// An Asset has many Vulnerabilities and many Incidents.
Asset.hasMany(Vulnerability, { foreignKey: { name: 'assetId', allowNull: false }, onDelete: 'CASCADE' });
Vulnerability.belongsTo(Asset, { foreignKey: { name: 'assetId', allowNull: false } });

Asset.hasMany(Incident, { foreignKey: { name: 'assetId', allowNull: false }, onDelete: 'CASCADE' });
Incident.belongsTo(Asset, { foreignKey: { name: 'assetId', allowNull: false } });

// A User has many assigned Vulnerabilities and many reported Incidents.
User.hasMany(Vulnerability, { foreignKey: 'assignedTo', as: 'assignedVulnerabilities' });
Vulnerability.belongsTo(User, { foreignKey: 'assignedTo', as: 'assignee' });

User.hasMany(Incident, { foreignKey: { name: 'reportedBy', allowNull: false }, as: 'reportedIncidents' });
Incident.belongsTo(User, { foreignKey: { name: 'reportedBy', allowNull: false }, as: 'reporter' });

module.exports = { sequelize, User, Asset, Vulnerability, Incident };
