import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';

import { ActivatedRoute, Router } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { egyptianPhone, notBlank } from 'src/app/validators/validators';
import { CartService } from 'src/app/services/cart.service';
import { CartStore } from 'src/app/stores/cart.store';

@Component({
    selector: 'check-out',
    imports: [ReactiveFormsModule],
    templateUrl: './check-out.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./check-out.component.scss']
})
export class CheckOutComponent implements OnInit{
  constructor(private _ActivatedRoute:ActivatedRoute , private _FormBuilder:NonNullableFormBuilder , private _CartService:CartService){}

  private _Router = inject(Router)
  private _ToastrService = inject(ToastrService)
  readonly cart = inject(CartStore)

  cartID:any = ""

  ngOnInit(): void {
    this._ActivatedRoute.paramMap.subscribe({
      next:(params)=>{
        this.cartID = params.get('cartID')
      }
    })
  }

  checkOutForm = this._FormBuilder.group({
    details:['',[Validators.required,Validators.minLength(5),notBlank()]],
    phone:['',[Validators.required,egyptianPhone()]],
    city:['',[Validators.required,Validators.minLength(2),notBlank()]],
  })

  isSubmitting = false

  /** The API stores the order and empties the cart, so this is a real write, not a redirect to a payment page. */
  getUserData():void{
    if (this.checkOutForm.invalid || this.isSubmitting) { this.checkOutForm.markAllAsTouched(); return }
    this.isSubmitting = true
    this._CartService.checkOut(this.cartID , this.checkOutForm.getRawValue() ).subscribe({
      error:(err)=>{
        this.isSubmitting = false
        this._ToastrService.error(err?.error?.message ?? 'Could not place the order. Please try again.')
      },
      next:(response)=>{
        this.isSubmitting = false
        if (response.status == "success") {
          this.cart.reset()
          this._ToastrService.success('Order placed. You can find it under My Orders.')
          this._Router.navigate(['/allorders'])
        }
      }
    })
  }

}
