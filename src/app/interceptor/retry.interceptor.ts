import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

export const RETRY_COUNT = 2;
export const RETRY_BASE_MS = 300;

/** Network failures and 5xx on idempotent GETs are retried twice with exponential backoff (300ms, 600ms). */
export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') return next(req);
  return next(req).pipe(
    retry({
      count: RETRY_COUNT,
      delay: (error: unknown, attempt: number) =>
        error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)
          ? timer(RETRY_BASE_MS * 2 ** (attempt - 1))
          : throwError(() => error),
    })
  );
};
