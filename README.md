# FreshCart

Built: 2026

An e-commerce front end in Angular: browse products, search, categories, brands, cart, wishlist, checkout and order history, all against a practice REST API.

Live: https://freshcart-ahmed.vercel.app/

## Stack

- Angular 22.3, standalone components, lazy-loaded routes, no NgModules
- TypeScript 6.0, RxJS 7.8
- Bootstrap 5.3 and Font Awesome for layout and icons
- ngx-pagination, ngx-owl-carousel-o, ngx-spinner, ngx-toastr
- No state library: services over `HttpClient`, with a `BehaviorSubject` each for the cart and wishlist counts

## Install and run

```bash
npm install
npm start          # dev server on http://localhost:4200
npm run build      # production build
```

Node 22.22+ (or 24.15+), npm 10+. `baseHref` is `./`, so the build also works from a sub-folder.

## What it does

- `/login`, `/register`, `/resetPassword`: sign in, sign up, and a three-step reset (request a code, verify it, set a new password).
- Everything else sits behind `authGuard`: `/home`, `/products`, `/categories`, `/brands`, `/details/:id`, `/cart`, `/wishList`, `/checkOut/:cartID`, `/allorders`. Without a saved token you are sent to `/login`.
- `my-http.interceptor.ts` adds the saved token as a `token` header on every outgoing request. `loading.interceptor.ts` shows and hides a global spinner around each request.
- Two pipes: `search` filters products by title, `sliceText` cuts text down to a word count.

## What is real vs demo

Real: every product, category, subcategory, brand, cart line, wishlist item and order comes from a live REST API at runtime, `https://ecommerce.routemisr.com`, a practice e-commerce API. Sign-up, sign-in and password reset are real requests too, so an account registered here exists on that server.

Demo: it is a practice API with practice catalogue data, and this is not a real store. Checkout asks the API for a Stripe Checkout session and sends the browser there (`window.open(response.session.url)`), so card details are typed on Stripe and never in this app. The return URL after payment is hardcoded in `src/app/services/cart.service.ts` to an older deployment (`fresh-cart-ecommerce-app-mu.vercel.app`), so a completed payment may land back on that URL rather than the current site.

Auth is demo-grade on purpose: the token lives in `localStorage`, the guard only checks that a token exists, and `jwt-decode` reads the user id out of it on the client. Fine for a portfolio project, not a security model to copy.

The images in `src/assets/images` are static design assets bundled with the app (banners, logos, card marks), not data.

## Tests

The `.spec.ts` files are the Angular CLI defaults ("should create"). There is no meaningful test suite here.
