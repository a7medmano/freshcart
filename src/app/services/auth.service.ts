import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  constructor(private _HttpClient: HttpClient, private _Router:Router) {}

  baseURL: string = environment.apiBaseUrl;
  globalToken: string | null = null;

  //save global token
  saveTokenGlobal(): void {
    if (localStorage.getItem('token') != null) {
      this.globalToken = localStorage.getItem('token');
    }else{this._Router.navigate(['/login'])}
  }

  // register
  register(userData: any): Observable<any> {
    return this._HttpClient.post(
      this.baseURL + '/api/v1/auth/signup',
      userData
    );
  }

  // login
  login(userData: any): Observable<any> {
    return this._HttpClient.post(
      this.baseURL + '/api/v1/auth/signin',
      userData
    );
  }

  /** Confirms an email address, or finishes a two-step sign-in, with the 6-digit code. */
  verifyOtp(userData: { email: string; code: string; purpose: string }): Observable<any> {
    return this._HttpClient.post(this.baseURL + '/api/v1/auth/verifyOtp', userData);
  }

  resendOtp(userData: { email: string; purpose: string }): Observable<any> {
    return this._HttpClient.post(this.baseURL + '/api/v1/auth/resendOtp', userData);
  }

  /** Turns the optional second step at sign-in on or off for the signed-in user. */
  setTwoFactor(enabled: boolean): Observable<any> {
    return this._HttpClient.put(this.baseURL + '/api/v1/auth/two-factor', { enabled });
  }
}
