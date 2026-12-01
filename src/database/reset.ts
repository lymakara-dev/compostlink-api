import { config as loadEnv } from 'dotenv';
loadEnv();

import AppDataSource from '../config/typeorm.config';

/**
 * Drops the whole public schema. Demo/development only.
 * After this, `npm run migration:run` recreates the schema.
 */
async function main(): Promise<void> {
  if (process.env.SEED_RESET !== 'true') {
    console.error(
      'Refusing to reset. Set SEED_RESET=true to confirm (this deletes all data).',
    );
    process.exit(1);
  }
  const dataSource = await AppDataSource.initialize();
  try {
    await dataSource.query('DROP SCHEMA public CASCADE');
    await dataSource.query('CREATE SCHEMA public');
    console.log('Schema dropped and recreated. Run npm run migration:run.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('Reset failed:', error);
  process.exit(1);
});
