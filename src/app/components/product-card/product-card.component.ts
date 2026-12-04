import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from 'src/app/interfaces/product';
import { SliceTextPipe } from 'src/app/pipes/slice-text.pipe';
import { CartStore } from 'src/app/stores/cart.store';
import { WishlistStore } from 'src/app/stores/wishlist.store';

@Component({
  selector: 'product-card',
  imports: [RouterLink, SliceTextPipe, CurrencyPipe],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  readonly cart = inject(CartStore);
  readonly wishlist = inject(WishlistStore);
}
