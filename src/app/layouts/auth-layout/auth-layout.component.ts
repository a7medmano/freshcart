import { Component, signal, ChangeDetectionStrategy } from '@angular/core';

import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
    selector: 'auth-layout',
    imports: [RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './auth-layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./auth-layout.component.scss']
})
export class AuthLayoutComponent {
  /** Mobile menu state for the auth header. */
  readonly menuOpen = signal(false);


}
