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
