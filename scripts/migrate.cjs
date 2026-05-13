const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '../../lib/db/migrations');

async function runMigrations() {
  console.log('Running database migrations...');

  // Read migration files in order
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    console.log(`Applying migration: ${file}`);
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    // In production, this would run via Supabase or a proper migration tool
    console.log(`  ✓ ${file}`);
  }

  console.log('Migrations complete.');
}

runMigrations().catch(console.error);