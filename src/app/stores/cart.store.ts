import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, concatMap, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { cartData } from '../interfaces/cart';
import { CartService } from '../services/cart.service';

type CartLine = cartData['products'][number];

export interface CartState {
  cartId: string;
  items: CartLine[];
  totalPrice: number;
  count: number;
  loading: boolean;
}

export const initialCartState: CartState = { cartId: '', items: [], totalPrice: 0, count: 0, loading: false };

/** Single source of truth for the cart: the header badge, the cart page and every "Add to cart" button read it. */
export const CartStore = signalStore(
  { providedIn: 'root' },
  withState<CartState>(initialCartState),
  withMethods((store, api = inject(CartService), toastr = inject(ToastrService), router = inject(Router)) => {
    const fail = () => {
      toastr.error('Something went wrong. Please try again.');
      patchState(store, { loading: false });
      return EMPTY;
    };
    const apply = (response: any) =>
      patchState(store, {
        cartId: response.data?._id ?? store.cartId(),
        items: response.data?.products ?? [],
        totalPrice: response.data?.totalCartPrice ?? 0,
        count: response.numOfCartItems ?? response.data?.products?.length ?? 0,
        loading: false,
      });

    return {
      load: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { loading: true })),
          switchMap(() =>
            api.getUserCart().pipe(
              tap(apply),
              catchError(() => {
                patchState(store, { loading: false });
                return EMPTY;
              })
            )
          )
        )
      ),
      /** concatMap: rapid clicks on different products all go through, in order. */
      add: rxMethod<string>(
        pipe(
          concatMap((id) => {
            if (localStorage.getItem('token') === null) {
              router.navigate(['/login']);
              return EMPTY;
            }
            return api.addToCart(id).pipe(
                tap((response) => {
                  apply(response);
                  toastr.success(response.message);
                }),
                catchError(fail)
              );
          })
        )
      ),
      remove: rxMethod<string>(
        pipe(concatMap((id) => api.RemoveItem(id).pipe(tap(apply), catchError(fail))))
      ),
      setQuantity: rxMethod<{ id: string; quantity: number }>(
        pipe(
          concatMap(({ id, quantity }) =>
            api.updateCount(id, quantity).pipe(
              tap((response) => apply({ ...response, numOfCartItems: store.count() })),
              catchError(fail)
            )
          )
        )
      ),
      reset(): void {
        patchState(store, initialCartState);
      },
    };
  })
);
