import { Component, ChangeDetectionStrategy } from '@angular/core';

import { NonNullableFormBuilder, Validators ,ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { egyptianPhone, matchesSibling, notBlank } from 'src/app/validators/validators';
import { AuthService } from 'src/app/services/auth.service';

@Component({
    selector: 'register',
    imports: [ReactiveFormsModule],
    templateUrl: './register.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./register.component.scss']
})
export class RegisterComponent {
  constructor(private _FormBuilder:NonNullableFormBuilder , private _Router:Router , private _AuthService:AuthService){}

  isLoading:boolean = false
  serverErrorResponse:string=""

  registerForm = this._FormBuilder.group({
    name:["",[Validators.required,Validators.minLength(3),Validators.maxLength(20),notBlank()]],
    email:["",[Validators.required,Validators.email]],
    password:["",[Validators.required,Validators.pattern(/^[A-Z][a-z0-9]{6,}$/)]],
    rePassword:["",[matchesSibling('password')]],
    phone:["",[Validators.required,egyptianPhone()]]
  })

  private readonly syncRePassword = this.registerForm.controls.password.valueChanges.subscribe(() => this.registerForm.controls.rePassword.updateValueAndValidity())

  sendRegisterData():void{
    if (this.registerForm.valid) {
      this.isLoading=true
      let userData = this.registerForm.value
      // using register API
      this._AuthService.register(userData).subscribe({
        next:(response)=>{
          this.isLoading=false
          // Sign-up answers the same way for a new and an existing address, so it hands back no
          // token: the next step is signing in with the email and password just chosen.
          if (response?.token) {
            localStorage.setItem('token', response.token)
            this._AuthService.saveTokenGlobal()
            this._Router.navigate(['/home'])
            return
          }
          this._Router.navigate(['/login'], { queryParams: { registered: '1' } })
        }
        ,error:(err)=>{
          this.isLoading=false
          this.serverErrorResponse=err?.error?.message ?? 'Could not register. Please try again.'
        }
      })
    }
  }

}

