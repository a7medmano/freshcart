import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { NgxSpinnerModule } from 'ngx-spinner';
import { AppUpdateService } from './services/app-update.service';
import { FooterComponent } from './components/footer/footer.component';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, NgxSpinnerModule, FooterComponent],
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'FreshCart';

  constructor() {
    inject(AppUpdateService).watch();
  }
}
