import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { Product } from '../interfaces/product';
import { ProductService } from '../services/product.service';
import { CatalogueStore } from './catalogue.store';

const p = (title: string, cat: string, price: number, rating: number) =>
  ({ _id: title, title, category: { name: cat }, price: String(price), ratingsAverage: String(rating) }) as unknown as Product;
const data = [p('Apple juice', 'Drinks', 30, 4.1), p('Banana', 'Fruit', 10, 4.8), p('Apple', 'Fruit', 20, 3.9)];

describe('CatalogueStore', () => {
  let api: jasmine.SpyObj<ProductService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<ProductService>('ProductService', ['getAllProductsAllPages']);
    api.getAllProductsAllPages.and.returnValue(of(data));
    TestBed.configureTestingModule({
      providers: [
        { provide: ProductService, useValue: api },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error']) },
      ],
    });
  });

  it('loads the full catalogue once', () => {
    const store = TestBed.inject(CatalogueStore);
    store.load();
    store.load();
    expect(api.getAllProductsAllPages).toHaveBeenCalledTimes(1);
    expect(store.products().length).toBe(3);
  });

  it('searches across all products, case-insensitively', () => {
    const store = TestBed.inject(CatalogueStore);
    store.load();
    store.setQuery('APPLE');
    expect(store.filtered().map((x) => x.title)).toEqual(['Apple juice', 'Apple']);
  });

  it('combines category and search, and lists the categories', () => {
    const store = TestBed.inject(CatalogueStore);
    store.load();
    expect(store.categories()).toEqual(['Drinks', 'Fruit']);
    store.setCategory('Fruit');
    store.setQuery('apple');
    expect(store.filtered().map((x) => x.title)).toEqual(['Apple']);
  });

  it('sorts by price and by rating without changing the source list', () => {
    const store = TestBed.inject(CatalogueStore);
    store.load();
    store.setSort('price-asc');
    expect(store.filtered().map((x) => x.price)).toEqual(['10', '20', '30']);
    store.setSort('price-desc');
    expect(store.filtered().map((x) => x.price)).toEqual(['30', '20', '10']);
    store.setSort('rating');
    expect(store.filtered()[0].title).toBe('Banana');
    expect(store.products()[0].title).toBe('Apple juice');
  });

  it('clearFilters() resets query, category and sort', () => {
    const store = TestBed.inject(CatalogueStore);
    store.load();
    store.setQuery('x');
    store.setCategory('Fruit');
    store.setSort('rating');
    store.clearFilters();
    expect(store.filtered().length).toBe(3);
    expect(store.sort()).toBe('relevance');
  });
});
