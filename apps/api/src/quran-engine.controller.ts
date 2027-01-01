import { Controller, Get } from '@nestjs/common';
import type { QuranEngineMetadataResponse } from '../../../packages/contracts/src';

@Controller('quran/engine')
export class QuranEngineController {
  @Get()
  getMetadata(): QuranEngineMetadataResponse {
    return {
      engineVersion: '1.0.1',
      reactNativePackageVersion: '1.0.1',
      dataVersion: '1.1.0',
      mushafId: 'hafs-kfgqpc-1441',
      pageCount: 604,
      cdnBaseUrl: 'https://cdn.quran.ws/qvp',
    };
  }
}
