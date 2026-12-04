import { ApplicationConfig } from '@angular/core';
import { provideRouter} from '@angular/router';
import { routes } from './app.routes';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideToastr } from 'ngx-toastr';
import { MyHttpInterceptor } from './interceptor/my-http.interceptor';
import { LoadingInterceptor } from './interceptor/loading.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes), provideHttpClient(withXhr(), withInterceptorsFromDi()),provideAnimations() , provideToastr(),
  {provide:HTTP_INTERCEPTORS,useClass:MyHttpInterceptor,multi:true},
  {provide:HTTP_INTERCEPTORS,useClass:LoadingInterceptor,multi:true},
  ],
};
