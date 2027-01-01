export const QURAN_ENGINE = {
  engineVersion: '1.0.1',
  reactNativePackageVersion: '1.0.1',
  dataVersion: '1.1.0',
  mushafId: 'hafs-kfgqpc-1441',
  pageCount: 604,
  cdnBaseUrl: 'https://cdn.quran.ws/qvp',
} as const;

export function formatQuranPageNumber(pageNumber: number): string {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > QURAN_ENGINE.pageCount) {
    throw new RangeError('Quran page number must be between 1 and 604.');
  }
  return String(pageNumber).padStart(3, '0');
}

export function getQuranPageUrl(pageNumber: number): string {
  const filename = formatQuranPageNumber(pageNumber);
  return `${QURAN_ENGINE.cdnBaseUrl}/${QURAN_ENGINE.dataVersion}/${QURAN_ENGINE.mushafId}/${filename}.qvp`;
}
