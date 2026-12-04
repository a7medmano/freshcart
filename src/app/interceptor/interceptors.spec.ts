import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { authInterceptor } from './auth.interceptor';
import { loadingInterceptor } from './loading.interceptor';
import { retryInterceptor } from './retry.interceptor';
import { errorInterceptor } from './error.interceptor';

describe('HTTP interceptors', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    spinner = jasmine.createSpyObj<NgxSpinnerService>('NgxSpinnerService', ['show', 'hide']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor, loadingInterceptor, errorInterceptor, retryInterceptor])
        ),
        provideHttpClientTesting(),
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  describe('auth', () => {
    it('sends the stored token in a token header', () => {
      localStorage.setItem('token', 'stored-token');
      http.get('/api/v1/products').subscribe();
      const req = httpMock.expectOne('/api/v1/products');
      expect(req.request.headers.get('token')).toBe('stored-token');
      req.flush({});
    });

    it('sends no token header when nothing is stored', () => {
      http.get('/api/v1/products').subscribe();
      const req = httpMock.expectOne('/api/v1/products');
      expect(req.request.headers.has('token')).toBeFalse();
      req.flush({});
    });

    it('leaves other headers, the method and the body alone', () => {
      localStorage.setItem('token', 'stored-token');
      http.post('/api/v1/cart', { productId: 'p1' }, { headers: { 'X-Trace': 'abc' } }).subscribe();
      const req = httpMock.expectOne('/api/v1/cart');
      expect(req.request.headers.get('X-Trace')).toBe('abc');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ productId: 'p1' });
      req.flush({});
    });
  });

  describe('loading', () => {
    it('shows the spinner while the request is open and hides it on success', () => {
      http.post('/x', {}).subscribe();
      const req = httpMock.expectOne('/x');
      expect(spinner.show).toHaveBeenCalledTimes(1);
      expect(spinner.hide).not.toHaveBeenCalled();
      req.flush({});
      expect(spinner.hide).toHaveBeenCalledTimes(1);
    });

    it('hides the spinner when the request fails', () => {
      http.post('/x', {}).subscribe({ error: () => {} });
      httpMock.expectOne('/x').flush('boom', { status: 400, statusText: 'Bad Request' });
      expect(spinner.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('error', () => {
    it('clears the token and goes to /login on a 401 for a signed-in request', () => {
      localStorage.setItem('token', 't');
      http.get('/api/v1/cart').subscribe({ error: () => {} });
      httpMock.expectOne('/api/v1/cart').flush('no', { status: 401, statusText: 'Unauthorized' });
      expect(localStorage.getItem('token')).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('leaves a wrong-password 401 on the auth endpoints to the login form', () => {
      localStorage.setItem('token', 't');
      http.post('/api/v1/auth/signin', {}).subscribe({ error: () => {} });
      httpMock.expectOne('/api/v1/auth/signin').flush('no', { status: 401, statusText: 'Unauthorized' });
      expect(localStorage.getItem('token')).toBe('t');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('does not redirect on a 404', () => {
      localStorage.setItem('token', 't');
      http.post('/api/v1/cart', {}).subscribe({ error: () => {} });
      httpMock.expectOne('/api/v1/cart').flush('no', { status: 404, statusText: 'Not Found' });
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('retry', () => {
    it('retries a failing GET with backoff and then succeeds', async () => {
      let result: unknown;
      http.get('/api/v1/products').subscribe((r) => (result = r));
      httpMock.expectOne('/api/v1/products').flush('x', { status: 500, statusText: 'Server Error' });
      await new Promise((r) => setTimeout(r, 350));
      httpMock.expectOne('/api/v1/products').flush({ ok: true });
      expect(result).toEqual({ ok: true });
    });

    it('does not retry a 404 or a non-GET request', () => {
      http.get('/a').subscribe({ error: () => {} });
      httpMock.expectOne('/a').flush('x', { status: 404, statusText: 'Not Found' });
      http.post('/b', {}).subscribe({ error: () => {} });
      httpMock.expectOne('/b').flush('x', { status: 500, statusText: 'Server Error' });
      httpMock.verify();
    });
  });
});
