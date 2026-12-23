import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { Product } from '../interfaces/product';
import { environment } from '../../environments/environment';

// The service builds its URLs from the environment, which is empty in development so requests go
// through the dev proxy. Hard-coding the production host here made these two tests fail the moment
// that changed, so the expectation is derived from the same value the service reads.
const base = environment.apiBaseUrl;

function product(id: string, title: string): Product {
  return { _id: id, title } as Product;
}

describe('ProductService', () => {
  let service: ProductService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('returns one page as-is when the catalogue has a single page', () => {
    let result: Product[] = [];
    service.getAllProductsAllPages().subscribe((products) => (result = products));

    httpMock.expectOne(`${base}/api/v1/products?page=1`).flush({
      results: 2,
      metadata: { currentPage: 1, numberOfPages: 1, limit: 40 },
      data: [product('a', 'Alpha'), product('b', 'Beta')],
    });

    expect(result.length).toBe(2);
    expect(result.map((p) => p._id)).toEqual(['a', 'b']);
  });

  it('fetches every page and returns the whole catalogue in order', () => {
    let result: Product[] = [];
    service.getAllProductsAllPages().subscribe((products) => (result = products));

    httpMock.expectOne(`${base}/api/v1/products?page=1`).flush({
      results: 3,
      metadata: { currentPage: 1, numberOfPages: 2, limit: 2 },
      data: [product('a', 'Alpha'), product('b', 'Beta')],
    });
    httpMock.expectOne(`${base}/api/v1/products?page=2`).flush({
      results: 3,
      metadata: { currentPage: 2, numberOfPages: 2, limit: 2 },
      data: [product('c', 'Gamma')],
    });

    expect(result.map((p) => p._id)).toEqual(['a', 'b', 'c']);
  });
});
