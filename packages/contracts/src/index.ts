export interface HealthResponse {
  status: 'ok';
  service: 'quran-journey-api';
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error: string;
}
