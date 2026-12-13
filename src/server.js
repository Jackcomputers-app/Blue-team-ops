require('dotenv').config();
const app = require('./app');
const { sequelize } = require('./models');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const PORT = process.env.PORT || 3000;

sequelize
  .sync()
  .then(() => {
    app.listen(PORT, () => console.log(`Blue Team Ops API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not start the database:', err.message);
    process.exit(1);
  });
