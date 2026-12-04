import { HttpInterceptorFn } from '@angular/common/http';

/** Adds the saved token as a `token` header on every outgoing request. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  return next(token ? req.clone({ setHeaders: { token } }) : req);
};
