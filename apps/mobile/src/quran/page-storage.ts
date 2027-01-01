import { Directory, File, Paths } from 'expo-file-system';
import { getQuranPageUrl, formatQuranPageNumber, QURAN_ENGINE } from './engine-config';

const pendingDownloads = new Map<number, Promise<string>>();

async function downloadPage(pageNumber: number): Promise<string> {
  const directory = new Directory(
    Paths.document,
    'quran-pages',
    QURAN_ENGINE.dataVersion,
    QURAN_ENGINE.mushafId,
  );
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }

  const filename = `${formatQuranPageNumber(pageNumber)}.qvp`;
  const destination = new File(directory, filename);
  if (destination.exists && destination.size > 0) {
    return destination.uri;
  }

  const downloaded = await File.downloadFileAsync(getQuranPageUrl(pageNumber), destination);
  if (!downloaded.exists || downloaded.size <= 0) {
    throw new Error('تعذر تنزيل صفحة المصحف بصورة سليمة.');
  }
  return downloaded.uri;
}

/** Downloads a pinned Quran.ws page once and keeps it in persistent app storage for offline reading. */
export function getLocalQuranPageUri(pageNumber: number): Promise<string> {
  formatQuranPageNumber(pageNumber);
  const pending = pendingDownloads.get(pageNumber);
  if (pending) return pending;

  const task = downloadPage(pageNumber).finally(() => pendingDownloads.delete(pageNumber));
  pendingDownloads.set(pageNumber, task);
  return task;
}
