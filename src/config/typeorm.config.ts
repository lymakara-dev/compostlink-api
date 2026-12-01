import { DataSource } from 'typeorm';
import { config } from 'dotenv';
config();

/**
 * Single source of truth for TypeORM CLI commands (migration:generate, migration:run...).
 * The Nest app uses `src/database.module.ts`, which reads the same variables.
 */
const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  synchronize: false,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*-migration.ts'],
  migrationsRun: false,
  logging: process.env.TYPEORM_LOGGING === 'true',
});

export default AppDataSource;
