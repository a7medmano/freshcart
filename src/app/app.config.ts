import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideToastr } from 'ngx-toastr';
import { routes } from './app.routes';
import { authInterceptor } from './interceptor/auth.interceptor';
import { loadingInterceptor } from './interceptor/loading.interceptor';
import { errorInterceptor } from './interceptor/error.interceptor';
import { retryInterceptor } from './interceptor/retry.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withXhr(),
      withInterceptors([authInterceptor, loadingInterceptor, errorInterceptor, retryInterceptor])
    ),
    provideAnimations(),
    provideToastr(),
  ],
};
