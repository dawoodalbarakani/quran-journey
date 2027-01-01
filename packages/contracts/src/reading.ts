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
