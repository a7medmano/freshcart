import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { egyptianPhone, notBlank } from 'src/app/validators/validators';
import { CartService } from 'src/app/services/cart.service';

@Component({
    selector: 'check-out',
    imports: [ReactiveFormsModule],
    templateUrl: './check-out.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./check-out.component.scss']
})
export class CheckOutComponent implements OnInit{
  constructor(private _ActivatedRoute:ActivatedRoute , private _FormBuilder:NonNullableFormBuilder , private _CartService:CartService){}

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

  getUserData():void{
    if (this.checkOutForm.invalid || this.isSubmitting) { this.checkOutForm.markAllAsTouched(); return }
    this.isSubmitting = true
    let userData = this.checkOutForm.getRawValue()
    this._CartService.checkOut(this.cartID , userData ).subscribe({
      error:()=>{ this.isSubmitting = false },
      next:(response)=>{
        if (response.status == "success") {
          window.open(response.session.url,"_self")
          
        }
      }
    })    
  }

}
