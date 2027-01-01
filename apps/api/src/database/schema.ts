import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const schemaMigrations = sqliteTable('schema_migrations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  appliedAt: integer('applied_at').notNull(),
});

export const readingBookmarks = sqliteTable('reading_bookmarks', {
  id: text('id').primaryKey().notNull(),
  profileId: text('profile_id').notNull(),
  editionId: text('edition_id').notNull(),
  surah: integer('surah').notNull(),
  ayah: integer('ayah').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => ({
  profileEditionAyah: uniqueIndex('reading_bookmarks_profile_edition_ayah').on(
    table.profileId, table.editionId, table.surah, table.ayah,
  ),
}));

export const readingProgress = sqliteTable('reading_progress', {
  profileId: text('profile_id').notNull(),
  editionId: text('edition_id').notNull(),
  pageNumber: integer('page_number').notNull(),
  surah: integer('surah'),
  ayah: integer('ayah'),
  updatedAt: text('updated_at').notNull(),
}, (table) => ({
  profileEdition: uniqueIndex('reading_progress_profile_edition').on(table.profileId, table.editionId),
}));

export const readingSessions = sqliteTable('reading_sessions', {
  id: text('id').primaryKey().notNull(),
  profileId: text('profile_id').notNull(),
  editionId: text('edition_id').notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  startPage: integer('start_page').notNull(),
  endPage: integer('end_page').notNull(),
});
export const readingSessionPages = sqliteTable('reading_session_pages', {
  sessionId: text('session_id').notNull(),
  pageNumber: integer('page_number').notNull(),
  visitedAt: text('visited_at').notNull(),
}, (table) => ({
  sessionPage: uniqueIndex('reading_session_pages_session_page').on(table.sessionId, table.pageNumber),
}));

export const readingGoals = sqliteTable('reading_goals', {
  profileId: text('profile_id').primaryKey().notNull(),
  targetPages: integer('target_pages').notNull().default(5),
  targetMinutes: integer('target_minutes').notNull().default(15),
  updatedAt: text('updated_at').notNull(),
});
