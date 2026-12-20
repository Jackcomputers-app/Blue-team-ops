const { Sequelize } = require('sequelize');

// Three modes:
//  - tests:       in-memory SQLite, so each run starts clean
//                 (or PostgreSQL when TEST_DATABASE_URL is set; tests wipe that database)
//  - production:  PostgreSQL when DATABASE_URL is set (e.g. a Render Postgres database)
//  - local dev:   a SQLite file (DB_STORAGE, default database.sqlite)
let sequelize;

const isTest = process.env.NODE_ENV === 'test';
const postgresUrl = isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;

if (isTest && !postgresUrl) {
  sequelize = new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false });
} else if (postgresUrl) {
  sequelize = new Sequelize(postgresUrl, {
    dialect: 'postgres',
    logging: false,
    // Render's internal URL doesn't need SSL; set DB_SSL=true when using an external URL.
    dialectOptions:
      process.env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  });
} else {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: process.env.DB_STORAGE || 'database.sqlite',
    logging: false,
  });
}

module.exports = sequelize;
