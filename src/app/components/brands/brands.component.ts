import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { BrandsService } from 'src/app/services/brands.service';

@Component({
    selector: 'brands',
    imports: [],
    templateUrl: './brands.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./brands.component.scss']
})
export class BrandsComponent implements OnInit{
  constructor(private _BrandsService:BrandsService){}

  allBrands:any[]=[]
  loading = true
  failed = false

  ngOnInit(): void {
    this._BrandsService.getAllBrands().subscribe({
      next:(response)=>{
        this.allBrands = response?.data ?? []
        this.loading = false
      },
      error:()=>{
        this.failed = true
        this.loading = false
      }
    })
  }

}
