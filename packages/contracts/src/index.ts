export interface HealthResponse {
  status: 'ok';
  service: 'quran-journey-api';
}

export interface QuranEngineMetadataResponse {
  engineVersion: string;
  reactNativePackageVersion: string;
  dataVersion: string;
  mushafId: string;
  pageCount: number;
  cdnBaseUrl: string;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error: string;
}

export * from './reading.js';
