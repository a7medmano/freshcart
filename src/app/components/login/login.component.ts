import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { finalize } from 'rxjs';

@Component({
    selector: 'login',
    imports: [ReactiveFormsModule, FormsModule, RouterLink],
    templateUrl: './login.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  
  constructor(private _FormBuilder:NonNullableFormBuilder , private _Router:Router , private _AuthService:AuthService , private _Spinner:NgxSpinnerService){}

  isLoading:boolean = false
  serverErrorResponse:string=""

  // Two-step sign-in: the API answers the password step with status "2fa_required" and no token.
  needsOtp:boolean = false
  otpCode:string = ""
  otpEmail:string = ""
  otpNotice:string = ""
  otpError:string = ""
  otpBusy:boolean = false

  loginForm = this._FormBuilder.group({
    email:["",[Validators.required,Validators.email]],
    password:["",[Validators.required,]],
  })

  login():void{
    if (this.loginForm.invalid || this.isLoading) { this.loginForm.markAllAsTouched(); return }
    this.isLoading=true
    let userData = this.loginForm.value
    // Guarantee the global spinner closes however the request ends (success, error, or teardown).
    this._AuthService.login(userData).pipe(finalize(() => this._Spinner.hide())).subscribe({
      next:(response)=>{
        this.isLoading=false
        if (response?.status === "2fa_required") {
          this.needsOtp = true
          this.otpEmail = response.email ?? this.loginForm.value.email ?? ""
          this.otpNotice = response.code ? `${response.message}: ${response.code}` : (response.message ?? "Enter the 6-digit code")
          return
        }
        if (response.message == "success") {
          localStorage.setItem('token',response.token)
          this._AuthService.saveTokenGlobal()
          this._Router.navigate(['/home'])
        }
      }
      ,error:(err)=>{
        this.isLoading=false
        this.serverErrorResponse = err?.error?.message ?? 'Could not sign in. Please try again.'
      }
    })
  }

  verifyOtp():void{
    if (this.otpBusy) return
    const code = (this.otpCode ?? "").trim()
    if (!/^\d{6}$/.test(code)) { this.otpError = "Enter the 6-digit code"; return }
    this.otpBusy = true
    this.otpError = ""
    this._Spinner.show()
    this._AuthService.verifyOtp({ email: this.otpEmail, code, purpose: "login" })
      .pipe(finalize(() => { this.otpBusy = false; this._Spinner.hide() }))
      .subscribe({
        next:(response)=>{
          if (response?.token) {
            localStorage.setItem('token',response.token)
            this._AuthService.saveTokenGlobal()
            this._Router.navigate(['/home'])
          }
        },
        error:(err)=>{
          this.otpError = err?.error?.message ?? 'That code is not valid. Try again.'
        }
      })
  }
}
