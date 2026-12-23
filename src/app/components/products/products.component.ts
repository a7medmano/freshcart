import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { CatalogueStore, SortKey } from 'src/app/stores/catalogue.store';
import { WishlistStore } from 'src/app/stores/wishlist.store';
import { ProductCardComponent } from '../product-card/product-card.component';

@Component({
  selector: 'products',
  imports: [ReactiveFormsModule, NgxPaginationModule, ProductCardComponent],
  templateUrl: './products.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./products.component.scss'],
})
export class ProductsComponent implements OnInit {
  readonly catalogue = inject(CatalogueStore);
  private readonly wishlist = inject(WishlistStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = 40;
  /** Twelve cards is one screenful of the grid at md and up. */
  readonly skeletonCards = Array.from({ length: 12 }, (_, i) => i);
  readonly currentPage = signal(1);
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'relevance', label: 'Default order' },
    { value: 'price-asc', label: 'Price: low to high' },
    { value: 'price-desc', label: 'Price: high to low' },
    { value: 'rating', label: 'Best rated' },
  ];

  constructor() {
    // back to page 1 whenever the filtered list changes
    effect(() => {
      this.catalogue.filtered();
      this.currentPage.set(1);
    });
  }

  ngOnInit(): void {
    this.catalogue.clearFilters();
    this.catalogue.load();
    this.wishlist.load();

    // debounced search: one filter pass per pause in typing, not per keystroke
    this.searchControl.valueChanges
      .pipe(
        map((value) => value.trim()),
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((term) => this.catalogue.setQuery(term));
  }

  onCategory(event: Event): void {
    this.catalogue.setCategory((event.target as HTMLSelectElement).value);
  }

  onSort(event: Event): void {
    this.catalogue.setSort((event.target as HTMLSelectElement).value as SortKey);
  }

  clear(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.catalogue.clearFilters();
  }

  pageChanged(page: number): void {
    this.currentPage.set(page);
  }
}
