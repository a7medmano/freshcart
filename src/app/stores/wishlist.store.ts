import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, concatMap, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { Product } from '../interfaces/product';
import { WishlishService } from '../services/wishlish.service';

export interface WishlistState {
  products: Product[];
  ids: string[];
}

export const WishlistStore = signalStore(
  { providedIn: 'root' },
  withState<WishlistState>({ products: [], ids: [] }),
  withComputed(({ ids }) => ({
    count: computed(() => ids().length),
    has: computed(() => {
      const set = new Set(ids());
      return (id: string) => set.has(id);
    }),
  })),
  withMethods((store, api = inject(WishlishService), toastr = inject(ToastrService), router = inject(Router)) => {
    const load = rxMethod<void>(
      pipe(
        switchMap(() =>
          api.getUserWishList().pipe(
            tap((response) => {
              const products: Product[] = response.data ?? [];
              patchState(store, { products, ids: products.map((p) => p._id) });
            }),
            catchError(() => EMPTY)
          )
        )
      )
    );
    const fail = () => {
      toastr.error('Something went wrong. Please try again.');
      return EMPTY;
    };
    return {
      load,
      add: rxMethod<string>(
        pipe(
          concatMap((id) => {
            if (localStorage.getItem('token') === null) {
              router.navigate(['/login']);
              return EMPTY;
            }
            return api.addToWishList(id).pipe(
                tap((response) => {
                  patchState(store, { ids: response.data });
                  toastr.success(response.message);
                }),
                catchError(fail)
              );
          })
        )
      ),
      remove: rxMethod<string>(
        pipe(
          concatMap((id) =>
            api.removeFromWishList(id).pipe(
              tap((response) =>
                patchState(store, {
                  ids: response.data,
                  products: store.products().filter((p) => response.data.includes(p._id)),
                })
              ),
              catchError(fail)
            )
          )
        )
      ),
      reset(): void {
        patchState(store, { products: [], ids: [] });
      },
    };
  })
);
