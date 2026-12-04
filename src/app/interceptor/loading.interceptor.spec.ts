import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgxSpinnerService } from 'ngx-spinner';
import { LoadingInterceptor } from './loading.interceptor';

describe('LoadingInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;

  beforeEach(() => {
    spinner = jasmine.createSpyObj<NgxSpinnerService>('NgxSpinnerService', ['show', 'hide']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: LoadingInterceptor, multi: true },
        { provide: NgxSpinnerService, useValue: spinner },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('shows the spinner while the request is in flight and hides it when it succeeds', () => {
    http.get('/api/v1/products').subscribe();
    const req = httpMock.expectOne('/api/v1/products');
    expect(spinner.show).toHaveBeenCalledTimes(1);
    expect(spinner.hide).not.toHaveBeenCalled();
    req.flush({});
    expect(spinner.hide).toHaveBeenCalledTimes(1);
  });

  it('hides the spinner when the request fails', () => {
    http.get('/api/v1/products').subscribe({ error: () => {} });
    const req = httpMock.expectOne('/api/v1/products');
    expect(spinner.show).toHaveBeenCalledTimes(1);
    req.flush('boom', { status: 500, statusText: 'Server Error' });
    expect(spinner.hide).toHaveBeenCalledTimes(1);
  });

  it('shows once per request for two parallel requests', () => {
    http.get('/a').subscribe();
    http.get('/b').subscribe();
    httpMock.expectOne('/a').flush({});
    httpMock.expectOne('/b').flush({});
    expect(spinner.show).toHaveBeenCalledTimes(2);
    expect(spinner.hide).toHaveBeenCalledTimes(2);
  });
});
