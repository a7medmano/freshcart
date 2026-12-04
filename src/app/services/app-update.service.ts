import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { ToastrService } from 'ngx-toastr';
import { filter } from 'rxjs';

/** When a new build is downloaded by the service worker, offer a reload. */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly sw = inject(SwUpdate);
  private readonly toastr = inject(ToastrService);

  watch(): void {
    if (!this.sw.isEnabled) return;
    this.sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => {
        this.toastr
          .info('A new version of FreshCart is ready. Click to reload.', 'Update available', { disableTimeOut: true })
          .onTap.subscribe(() => document.location.reload());
      });
  }
}
