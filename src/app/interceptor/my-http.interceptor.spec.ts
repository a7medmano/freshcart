import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { MyHttpInterceptor } from './my-http.interceptor';

describe('MyHttpInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: MyHttpInterceptor, multi: true },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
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

  it('leaves the request headers alone apart from the token', () => {
    localStorage.setItem('token', 'stored-token');
    http.get('/api/v1/cart', { headers: { 'X-Trace': 'abc' } }).subscribe();
    const req = httpMock.expectOne('/api/v1/cart');
    expect(req.request.headers.get('X-Trace')).toBe('abc');
    expect(req.request.headers.get('token')).toBe('stored-token');
    req.flush({});
  });

  it('does not modify the request method or body', () => {
    localStorage.setItem('token', 'stored-token');
    http.post('/api/v1/cart', { productId: 'p1' }).subscribe();
    const req = httpMock.expectOne('/api/v1/cart');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ productId: 'p1' });
    req.flush({});
  });
});
