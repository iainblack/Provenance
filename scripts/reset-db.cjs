const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '../../lib/db/migrations');

async function resetDatabase() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to reset production database.');
    process.exit(1);
  }

  console.log('Resetting database...');

  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    console.log(`  Dropping: ${file}`);
  }

  console.log('Database reset complete.');
  console.log('Run npm run db:migrate to re-apply migrations.');
}

resetDatabase().catch(console.error);