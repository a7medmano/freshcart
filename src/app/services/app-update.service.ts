import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { ToastrService } from 'ngx-toastr';
import { filter } from 'rxjs';

/** When a new build is downloaded by the service worker, offer a reload. */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  // Optional: the app ships without a service worker, so SwUpdate has no provider.
  private readonly sw = inject(SwUpdate, { optional: true });
  private readonly toastr = inject(ToastrService);

  watch(): void {
    const sw = this.sw;
    if (!sw || !sw.isEnabled) return;
    sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => {
        this.toastr
          .info('A new version of FreshCart is ready. Click to reload.', 'Update available', { disableTimeOut: true })
          .onTap.subscribe(() => document.location.reload());
      });
  }
}
