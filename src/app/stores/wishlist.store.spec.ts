import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { WishlishService } from '../services/wishlish.service';
import { WishlistStore } from './wishlist.store';

describe('WishlistStore', () => {
  let api: jasmine.SpyObj<WishlishService>;

  beforeEach(() => {
    // `add()` refuses to work without a signed-in user, so these specs start signed in.
    localStorage.setItem('token', 'test-token');
    api = jasmine.createSpyObj<WishlishService>('WishlishService', ['getUserWishList', 'addToWishList', 'removeFromWishList']);
    TestBed.configureTestingModule({
      providers: [
        { provide: WishlishService, useValue: api },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
      ],
    });
  });

  it('load() keeps products and derives ids and count', () => {
    api.getUserWishList.and.returnValue(of({ data: [{ _id: 'a' }, { _id: 'b' }] }));
    const store = TestBed.inject(WishlistStore);
    store.load();
    expect(store.count()).toBe(2);
    expect(store.has()('a')).toBeTrue();
    expect(store.has()('z')).toBeFalse();
  });

  it('add() takes the id list from the API response', () => {
    api.addToWishList.and.returnValue(of({ message: 'added', data: ['a', 'c'] }));
    const store = TestBed.inject(WishlistStore);
    store.add('c');
    expect(store.ids()).toEqual(['a', 'c']);
    expect(store.count()).toBe(2);
  });

  it('remove() drops the product from the list shown on the wish list page', () => {
    api.getUserWishList.and.returnValue(of({ data: [{ _id: 'a' }, { _id: 'b' }] }));
    api.removeFromWishList.and.returnValue(of({ data: ['b'] }));
    const store = TestBed.inject(WishlistStore);
    store.load();
    store.remove('a');
    expect(store.products().map((p) => p._id)).toEqual(['b']);
    expect(store.count()).toBe(1);
  });
});
