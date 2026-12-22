import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { CatalogueStore } from 'src/app/stores/catalogue.store';
import { WishlistStore } from 'src/app/stores/wishlist.store';
import { CategorySliderComponent } from './category-slider/category-slider.component';
import { MainSliderComponent } from './main-slider/main-slider.component';
import { ProductCardComponent } from '../product-card/product-card.component';

@Component({
  selector: 'home',
  imports: [MainSliderComponent, CategorySliderComponent, ReactiveFormsModule, ProductCardComponent],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  readonly catalogue = inject(CatalogueStore);
  private readonly wishlist = inject(WishlistStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchControl = new FormControl('', { nonNullable: true });

  ngOnInit(): void {
    this.catalogue.clearFilters();
    this.catalogue.load();
    if (localStorage.getItem('token') !== null) this.wishlist.load();
    this.searchControl.valueChanges
      .pipe(
        map((value) => value.trim()),
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((term) => this.catalogue.setQuery(term));
  }
}
