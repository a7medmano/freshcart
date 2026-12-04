import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartStore } from 'src/app/stores/cart.store';

@Component({
  selector: 'cart',
  imports: [RouterLink],
  templateUrl: './cart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./cart.component.scss'],
})
export class CartComponent implements OnInit {
  readonly cart = inject(CartStore);

  ngOnInit(): void {
    this.cart.load();
  }
}
