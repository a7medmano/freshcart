import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { CartService } from '../services/cart.service';
import { CartStore } from './cart.store';

const line = (id: string, count = 1, price = 100) => ({ count, price, product: { _id: id, title: id, imageCover: '' } });
const cartResponse = (lines: ReturnType<typeof line>[], num = lines.length) => ({
  message: 'ok',
  numOfCartItems: num,
  data: { _id: 'cart1', totalCartPrice: lines.reduce((t, l) => t + l.count * l.price, 0), products: lines },
});

describe('CartStore', () => {
  let api: jasmine.SpyObj<CartService>;
  let toastr: jasmine.SpyObj<ToastrService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<CartService>('CartService', ['getUserCart', 'addToCart', 'RemoveItem', 'updateCount']);
    toastr = jasmine.createSpyObj<ToastrService>('ToastrService', ['success', 'error']);
    TestBed.configureTestingModule({
      providers: [
        { provide: CartService, useValue: api },
        { provide: ToastrService, useValue: toastr },
      ],
    });
  });

  it('starts empty', () => {
    const store = TestBed.inject(CartStore);
    expect(store.count()).toBe(0);
    expect(store.items()).toEqual([]);
  });

  it('load() fills items, total, count and cart id', () => {
    api.getUserCart.and.returnValue(of(cartResponse([line('a', 2), line('b')])));
    const store = TestBed.inject(CartStore);
    store.load();
    expect(store.items().length).toBe(2);
    expect(store.totalPrice()).toBe(300);
    expect(store.count()).toBe(2);
    expect(store.cartId()).toBe('cart1');
  });

  it('add() updates the count and shows the API message', () => {
    api.addToCart.and.returnValue(of(cartResponse([line('a')])));
    const store = TestBed.inject(CartStore);
    store.add('a');
    expect(api.addToCart).toHaveBeenCalledWith('a');
    expect(store.count()).toBe(1);
    expect(toastr.success).toHaveBeenCalledWith('ok');
  });

  it('add() on failure shows an error and keeps the previous state', () => {
    api.addToCart.and.returnValue(throwError(() => new Error('x')));
    const store = TestBed.inject(CartStore);
    store.add('a');
    expect(toastr.error).toHaveBeenCalled();
    expect(store.count()).toBe(0);
  });

  it('remove() and setQuantity() replace the lines with the API result', () => {
    api.updateCount.and.returnValue(of(cartResponse([line('a', 3)])));
    api.RemoveItem.and.returnValue(of(cartResponse([])));
    const store = TestBed.inject(CartStore);
    store.setQuantity({ id: 'a', quantity: 3 });
    expect(api.updateCount).toHaveBeenCalledWith('a', 3);
    expect(store.totalPrice()).toBe(300);
    store.remove('a');
    expect(store.items()).toEqual([]);
    expect(store.count()).toBe(0);
  });

  it('reset() clears everything (used on log out)', () => {
    api.addToCart.and.returnValue(of(cartResponse([line('a')])));
    const store = TestBed.inject(CartStore);
    store.add('a');
    store.reset();
    expect(store.count()).toBe(0);
    expect(store.cartId()).toBe('');
  });
});
