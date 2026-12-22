import {
  Component,
  ElementRef,
  inject,
  HostListener,
  OnInit,
  Renderer2,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';

import { signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { CartStore } from 'src/app/stores/cart.store';
import { WishlistStore } from 'src/app/stores/wishlist.store';
import { NetworkService } from 'src/app/services/network.service';

@Component({
    selector: 'main-layout',
    imports: [RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './main-layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./main-layout.component.scss']
})
export class MainLayoutComponent implements OnInit {
  constructor(private _Router: Router, private _Renderer2:Renderer2) {}

  readonly cart = inject(CartStore);
  readonly wishlist = inject(WishlistStore);
  readonly network = inject(NetworkService);

  /** The header shows the shop to everyone; the account links only to a signed-in user. */
  readonly signedIn = signal(localStorage.getItem('token') !== null);

  /** Mobile menu state for the header (replaces the Bootstrap collapse script). */
  readonly menuOpen = signal(false);

  ngOnInit(): void {
    // load cart and wishlist state on refresh, only when there is a session to load them for
    if (this.signedIn()) {
      this.cart.load();
      this.wishlist.load();
    }
  }

  logOut(): void {
    localStorage.removeItem('token');
    this.signedIn.set(false);
    this.cart.reset();
    this.wishlist.reset();
    this._Router.navigate(['/login']);
  }

  @ViewChild('mainNav') mainNav!:ElementRef
  @HostListener('window:scroll')
  onScroll():void{
    if (scrollY > 400) {
      this._Renderer2.addClass(this.mainNav.nativeElement,'p-3')
      this._Renderer2.addClass(this.mainNav.nativeElement,'shadow-lg')
    }else{
      this._Renderer2.removeClass(this.mainNav.nativeElement,'p-3')
      this._Renderer2.removeClass(this.mainNav.nativeElement,'shadow-lg')
    }
  }

  autoClose():void{
    document.querySelector("#navbarSupportedContent")?.classList.remove("show")    
  }
  
  

}

