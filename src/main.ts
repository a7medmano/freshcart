import { provideZoneChangeDetection } from "@angular/core";
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

/** How long the logo splash stays up on the first load, in milliseconds. Raise it for a slower intro. */
const SPLASH_MIN_MS = 2000;
/** Length of the fade-out; keep it in step with .app-splash--hide in index.html. */
const SPLASH_FADE_MS = 300;

const splashStart = performance.now();

function hideSplash(): void {
  const splash = document.getElementById('app-splash');
  if (!splash) return;
  const elapsed = performance.now() - splashStart;
  const remaining = Math.max(0, SPLASH_MIN_MS - elapsed);
  setTimeout(() => {
    splash.classList.add('app-splash--hide');
    setTimeout(() => splash.remove(), SPLASH_FADE_MS);
  }, remaining);
}

bootstrapApplication(AppComponent, {...appConfig, providers: [provideZoneChangeDetection(), ...appConfig.providers]})
  .then(hideSplash)
  .catch((err) => {
    console.error(err);
    hideSplash();
  });
