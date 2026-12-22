import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { Product } from '../interfaces/product';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProductService {

  constructor(private _HttpClient:HttpClient) { }

  baseURL: string = environment.apiBaseUrl;

  getAllProducts(page:number = 1):Observable<any>{
    return this._HttpClient.get(this.baseURL+`/api/v1/products?page=${page}`)
  }

  /** Fetches every page of the catalogue, so search runs over all products, not just one page. */
  getAllProductsAllPages(): Observable<Product[]> {
    return this.getAllProducts(1).pipe(
      switchMap((first: any) => {
        const pages: number = first?.metadata?.numberOfPages ?? 1;
        if (pages <= 1) {
          return of((first?.data ?? []) as Product[]);
        }
        const rest = Array.from({ length: pages - 1 }, (_, i) => this.getAllProducts(i + 2));
        return forkJoin(rest).pipe(
          map((responses: any[]) =>
            [first, ...responses].flatMap((response) => (response?.data ?? []) as Product[])
          )
        );
      })
    );
  }

  getProductDetails(id:string):Observable<any>{
    return this._HttpClient.get(this.baseURL+`/api/v1/products/${id}`)
  }

  
}
