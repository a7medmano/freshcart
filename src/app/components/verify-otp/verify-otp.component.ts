import { Component, ChangeDetectionStrategy, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from 'src/app/services/auth.service';

/** Second step of signup and of the optional two-step sign-in: the 6-digit code from the email. */
@Component({
  selector: 'verify-otp',
  imports: [ReactiveFormsModule],
  templateUrl: './verify-otp.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class VerifyOtpComponent implements OnInit {
  private _Route = inject(ActivatedRoute);
  private _Router = inject(Router);
  private _AuthService = inject(AuthService);
  private _ToastrService = inject(ToastrService);
  private _FormBuilder = inject(NonNullableFormBuilder);

  email = '';
  purpose: 'signup' | 'login' = 'signup';
  isLoading = false;
  serverErrorResponse = '';
  devCode = '';
  cooldown = 0;

  codeForm = this._FormBuilder.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  ngOnInit(): void {
    this._Route.queryParamMap.subscribe((params) => {
      this.email = params.get('email') ?? '';
      this.purpose = params.get('purpose') === 'login' ? 'login' : 'signup';
      this.devCode = params.get('devCode') ?? '';
    });
  }

  submit(): void {
    if (this.codeForm.invalid || this.isLoading) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.isLoading = true;
    this._AuthService.verifyOtp({
      email: this.email,
      code: this.codeForm.getRawValue().code,
      purpose: this.purpose,
    }).subscribe({
      next: (response) => {
        this.isLoading = false;
        localStorage.setItem('token', response.token);
        this._AuthService.saveTokenGlobal();
        this._Router.navigate(['/home']);
      },
      error: (err) => {
        this.isLoading = false;
        this.serverErrorResponse = err?.error?.message ?? 'Could not verify that code. Please try again.';
      },
    });
  }

  resend(): void {
    if (this.cooldown > 0 || this.isLoading) return;
    this._AuthService.resendOtp({ email: this.email, purpose: this.purpose }).subscribe({
      next: (response) => {
        this.devCode = response.devCode ?? '';
        this._ToastrService.success(response.message ?? 'A new code is on its way');
        this.startCooldown();
      },
      error: (err) => {
        this.serverErrorResponse = err?.error?.message ?? 'Could not send a new code.';
        this.startCooldown();
      },
    });
  }

  private startCooldown(): void {
    this.cooldown = 45;
    const timer = setInterval(() => {
      this.cooldown -= 1;
      if (this.cooldown <= 0) clearInterval(timer);
    }, 1000);
  }
}
