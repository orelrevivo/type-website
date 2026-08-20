import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

const databaseUrl = import.meta.env.VITE_DATABASE_URL || 'postgresql://neondb_owner:npg_C28uIftxUVJw@ep-sparkling-dawn-aun8cy57.c-10.us-east-1.aws.neon.tech/neondb?sslmode=require';
const sql = neon(databaseUrl);

export const db = drizzle(sql);
export { sql };
