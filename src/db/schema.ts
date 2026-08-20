import { pgTable, integer, numeric, timestamp, uuid } from 'drizzle-orm/pg-core';

export const typingTests = pgTable('typing_tests', {
  id: uuid('id').defaultRandom().primaryKey(),
  mode: integer('mode').notNull(),
  duration: integer('duration').notNull(),
  wpm: integer('wpm').notNull(),
  accuracy: numeric('accuracy', { precision: 5, scale: 2 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});
