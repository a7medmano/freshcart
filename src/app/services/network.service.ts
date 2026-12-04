import { Injectable, signal } from '@angular/core';

/** Tracks the browser's online/offline state as a signal (used by the offline banner). */
@Injectable({ providedIn: 'root' })
export class NetworkService {
  private readonly _online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly online = this._online.asReadonly();

  constructor() {
    window.addEventListener('online', () => this._online.set(true));
    window.addEventListener('offline', () => this._online.set(false));
  }
}
