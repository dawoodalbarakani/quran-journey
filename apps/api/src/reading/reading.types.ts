export interface AddBookmarkInput {
  profileId: string;
  editionId: string;
  surah: number;
  ayah: number;
}

export interface ReadingBookmark extends AddBookmarkInput {
  id: string;
  createdAt: string;
}

export interface SaveProgressInput {
  profileId: string;
  editionId: string;
  pageNumber: number;
  surah?: number | null;
  ayah?: number | null;
}

export interface ReadingProgress {
  profileId: string;
  editionId: string;
  pageNumber: number;
  surah: number | null;
  ayah: number | null;
  updatedAt: string;
}
