import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  constructor(private _HttpClient: HttpClient) {}

  baseURL: string = environment.apiBaseUrl;

  addToCart(currentID: string): Observable<any> {
    return this._HttpClient.post(
      this.baseURL + '/api/v2/cart',
      { productId: currentID }
    );
  }

  getUserCart(): Observable<any> {
    return this._HttpClient.get(this.baseURL + '/api/v2/cart');
  }

  RemoveItem(id: string): Observable<any> {
    return this._HttpClient.delete(this.baseURL + `/api/v2/cart/${id}`);
  }

  updateCount(id: string, newCount: number): Observable<any> {
    return this._HttpClient.put(this.baseURL + `/api/v2/cart/${id}`, {
      count: newCount,
    });
  }

  /** Turns the cart into an order on the API: it is stored there and the cart is emptied. */
  checkOut(cartID: string, userData: {}): Observable<any> {
    return this._HttpClient.post(this.baseURL + `/api/v1/orders/${cartID}`, {
      shippingAddress: userData,
    });
  }

  getUserOrders(userID: string): Observable<any> {
    return this._HttpClient.get(this.baseURL + `/api/v1/orders/user/${userID}`);
  }
}
