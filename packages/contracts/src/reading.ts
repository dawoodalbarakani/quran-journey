export interface ReadingBookmark {
  id: string;
  profileId: string;
  editionId: string;
  surah: number;
  ayah: number;
  createdAt: string;
}

export interface ReadingProgress {
  profileId: string;
  editionId: string;
  pageNumber: number;
  surah: number | null;
  ayah: number | null;
  updatedAt: string;
}

export interface CreateReadingBookmarkRequest {
  editionId: string;
  surah: number;
  ayah: number;
}

export interface SaveReadingProgressRequest {
  pageNumber: number;
  surah?: number | null;
  ayah?: number | null;
}

export interface ReadingSession {
  id: string;
  profileId: string;
  editionId: string;
  startedAt: string;
  endedAt: string | null;
  startPage: number;
  endPage: number;
}

export interface StartReadingSessionRequest {
  editionId: string;
  pageNumber: number;
}

export interface RecordReadingSessionPageRequest {
  pageNumber: number;
}

export interface DailyReadingStats {
  date: string;
  sessions: number;
  pagesRead: number;
  durationMs: number;
}

export interface ReadingGoals { profileId: string; targetPages: number; targetMinutes: number; updatedAt?: string; }
export interface SaveReadingGoalsRequest { targetPages: number; targetMinutes: number; }

export interface ReadingSyncOperation {
  operationId: string;
  type: 'bookmark.upsert' | 'bookmark.remove' | 'progress.save' | 'goals.save' | 'session.start' | 'session.page' | 'session.finish';
  payload: Record<string, unknown>;
}
export interface ReadingSyncBatchRequest { operations: ReadingSyncOperation[]; }
export interface ReadingSyncBatchResponse {
  applied: string[];
  duplicates: string[];
  rejected: Array<{ operationId: string; message: string }>;
}

export interface ReadingSyncChange {
  cursor: number;
  operationId: string;
  type: ReadingSyncOperation['type'];
  payload: Record<string, unknown>;
  createdAt: string;
}
export interface ReadingSyncChangesResponse {
  changes: ReadingSyncChange[];
  nextCursor: number;
}
