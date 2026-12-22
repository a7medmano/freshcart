import { HttpInterceptorFn } from '@angular/common/http';

/** Requests run without a global spinner: the app never blocks the page behind a rotating overlay. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => next(req);
