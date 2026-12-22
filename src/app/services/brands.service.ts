import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BrandsService {

  constructor(private _HttpClient:HttpClient) { }

  baseURL: string = environment.apiBaseUrl;

  getAllBrands():Observable<any>{
    return this._HttpClient.get(this.baseURL+'/api/v1/brands')
  }
}
