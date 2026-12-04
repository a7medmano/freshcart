import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { ToastrService } from 'ngx-toastr';
import { Product } from '../interfaces/product';
import { ProductService } from '../services/product.service';

export type SortKey = 'relevance' | 'price-asc' | 'price-desc' | 'rating';

export interface CatalogueState {
  products: Product[];
  loaded: boolean;
  loading: boolean;
  query: string;
  category: string;
  sort: SortKey;
}

/** The whole catalogue (loaded once) plus the search, category and sort the shop pages apply on top of it. */
export const CatalogueStore = signalStore(
  { providedIn: 'root' },
  withState<CatalogueState>({ products: [], loaded: false, loading: false, query: '', category: '', sort: 'relevance' }),
  withComputed(({ products, query, category, sort }) => ({
    categories: computed(() => [...new Set(products().map((p) => p.category?.name).filter(Boolean))].sort()),
    filtered: computed(() => {
      const q = query().trim().toLocaleLowerCase();
      const cat = category();
      let list = products().filter(
        (p) => (!q || p.title.toLocaleLowerCase().includes(q)) && (!cat || p.category?.name === cat)
      );
      switch (sort()) {
        case 'price-asc':
          list = [...list].sort((a, b) => Number(a.price) - Number(b.price));
          break;
        case 'price-desc':
          list = [...list].sort((a, b) => Number(b.price) - Number(a.price));
          break;
        case 'rating':
          list = [...list].sort((a, b) => Number(b.ratingsAverage) - Number(a.ratingsAverage));
          break;
      }
      return list;
    }),
  })),
  withMethods((store, api = inject(ProductService), toastr = inject(ToastrService)) => ({
    /** Fetches every page once; later calls are no-ops. */
    load(): void {
      if (store.loaded() || store.loading()) return;
      patchState(store, { loading: true });
      api.getAllProductsAllPages().subscribe({
        next: (products) => patchState(store, { products, loaded: true, loading: false }),
        error: () => {
          patchState(store, { loading: false });
          toastr.error('Something went wrong. Please try again.');
        },
      });
    },
    setQuery(query: string): void {
      patchState(store, { query });
    },
    setCategory(category: string): void {
      patchState(store, { category });
    },
    setSort(sort: SortKey): void {
      patchState(store, { sort });
    },
    clearFilters(): void {
      patchState(store, { query: '', category: '', sort: 'relevance' });
    },
  }))
);
