import { Component, ChangeDetectionStrategy } from '@angular/core';

import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';

@Component({
    selector: 'login',
    imports: [ReactiveFormsModule, RouterLink],
    templateUrl: './login.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  
  constructor(private _FormBuilder:NonNullableFormBuilder , private _Router:Router , private _AuthService:AuthService){}

  isLoading:boolean = false
  serverErrorResponse:string=""

  loginForm = this._FormBuilder.group({
    email:["",[Validators.required,Validators.email]],
    password:["",[Validators.required,]],
  })

  login():void{
    if (this.loginForm.invalid || this.isLoading) { this.loginForm.markAllAsTouched(); return }
    this.isLoading=true
    let userData = this.loginForm.value
    this._AuthService.login(userData).subscribe({
      next:(response)=>{
        this.isLoading=false
        if (response.requiresOtp) {
          this._Router.navigate(['/verify'], {
            queryParams: { email: response.email ?? userData.email, purpose: response.purpose ?? 'login', devCode: response.devCode ?? '' }
          })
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
}
