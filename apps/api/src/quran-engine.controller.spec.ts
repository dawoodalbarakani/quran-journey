import { QuranEngineController } from './quran-engine.controller';

describe('QuranEngineController', () => {
  it('publishes the pinned Quran.ws engine and page-data versions', () => {
    expect(new QuranEngineController().getMetadata()).toEqual({
      engineVersion: '1.0.1',
      reactNativePackageVersion: '1.0.1',
      dataVersion: '1.1.0',
      mushafId: 'hafs-kfgqpc-1441',
      pageCount: 604,
      cdnBaseUrl: 'https://cdn.quran.ws/qvp',
    });
  });
});
