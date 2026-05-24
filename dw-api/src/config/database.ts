/**
 * Database connection configuration helper.
 *
 * PRIMARY path: discrete DB_* env vars (the documented, preferred way).
 * OVERRIDE path: if DATABASE_URL is set explicitly it wins as-is, which lets
 *   existing environments (CI, legacy deploys) keep working without migration.
 *
 * Why discrete vars?
 *   - Each concern is independently settable/rotatable (password rotation does
 *     not require rebuilding the full URL string).
 *   - Secrets managers (AWS Secrets Manager, Vault) typically vend individual
 *     fields, not pre-assembled connection strings.
 *   - pg.Pool accepts discrete fields natively; passing them avoids URL-parsing
 *     round-trips and encoding edge-cases (passwords with special characters
 *     must be percent-encoded in URLs but not in discrete fields).
 *
 * DB_SCHEMA defaults to 'public'. It is carried in getDbConfig() for places
 * that need it (e.g. prisma.config.ts datasource url search_param), but is
 * NOT included in the pg.Pool config — pg itself doesn't have a schema option;
 * Prisma handles schema routing via the connection string it builds internally.
 */

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  schema: string;
}

/**
 * Read discrete DB_* env vars and return a typed config object.
 * Throws with an actionable message if a required var is missing and no
 * DATABASE_URL override is present.
 */
export function getDbConfig(): DbConfig {
  const host     = process.env['DB_HOST']     ?? 'localhost';
  const port     = parseInt(process.env['DB_PORT'] ?? '5432', 10);
  const user     = process.env['DB_USER'];
  const password = process.env['DB_PASSWORD'];
  const database = process.env['DB_NAME'];
  const schema   = process.env['DB_SCHEMA']   ?? 'public';

  // Validate required fields when not using a raw DATABASE_URL override.
  if (!process.env['DATABASE_URL']) {
    const missing: string[] = [];
    if (!user)     missing.push('DB_USER');
    if (!password) missing.push('DB_PASSWORD');
    if (!database) missing.push('DB_NAME');
    if (missing.length > 0) {
      throw new Error(
        `Missing required database env vars: ${missing.join(', ')}. ` +
        'Set these vars or provide DATABASE_URL to override.',
      );
    }
  }

  return {
    host,
    port,
    user:     user!,
    password: password!,
    database: database!,
    schema,
  };
}

/**
 * Build a postgres:// connection string from discrete DB_* vars.
 * If DATABASE_URL is already set in the environment, return it unchanged
 * (explicit override wins).
 *
 * The resulting string is suitable for:
 *   - Setting process.env['DATABASE_URL'] for Prisma CLI (migrate, generate, seed).
 *   - Anywhere that needs a URL rather than discrete fields.
 *
 * Password is percent-encoded so special characters survive URL parsing.
 */
export function buildDatabaseUrl(): string {
  if (process.env['DATABASE_URL']) {
    return process.env['DATABASE_URL'];
  }

  const { host, port, user, password, database, schema } = getDbConfig();

  // Percent-encode the password to handle special characters (#, @, /, etc.)
  const encodedPassword = encodeURIComponent(password);
  const encodedUser     = encodeURIComponent(user);

  return `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}?schema=${schema}`;
}
