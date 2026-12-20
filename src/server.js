require('dotenv').config();
const app = require('./app');
const { DataTypes } = require('sequelize');
const { sequelize } = require('./models');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const PORT = process.env.PORT || 3000;

// sync() creates missing tables but never adds columns to existing ones.
// Databases made before logout existed lack Users.tokenVersion, so add it if needed.
async function addMissingColumns() {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable('Users');
  if (!columns.tokenVersion) {
    await qi.addColumn('Users', 'tokenVersion', { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 });
    console.log('Added missing Users.tokenVersion column');
  }
}

sequelize
  .sync()
  .then(addMissingColumns)
  .then(() => {
    app.listen(PORT, () => console.log(`Blue Team Ops API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not start the database:', err.message);
    process.exit(1);
  });
