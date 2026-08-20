import 'dotenv/config';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

const statements = [
  `CREATE TABLE IF NOT EXISTS typing_tests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mode integer NOT NULL,
    duration integer NOT NULL,
    wpm integer NOT NULL,
    accuracy numeric(5, 2) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`
];

for (const statement of statements) {
  await sql.query(statement);
}

console.log('Database schema created successfully');
