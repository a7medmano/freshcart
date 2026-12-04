import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { WishlistStore } from 'src/app/stores/wishlist.store';
import { ProductCardComponent } from '../product-card/product-card.component';

@Component({
  selector: 'wish-list',
  imports: [ProductCardComponent],
  templateUrl: './wish-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./wish-list.component.scss'],
})
export class WishListComponent implements OnInit {
  readonly wishlist = inject(WishlistStore);

  ngOnInit(): void {
    this.wishlist.load();
  }
}
