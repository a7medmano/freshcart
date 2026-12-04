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
npm install --legacy-peer-deps
npm start          # dev server on http://localhost:4200
npm run build      # production build
```

Node 22.22+ (or 24.15+), npm 10+. `baseHref` is `./`, so the build also works from a sub-folder.

`--legacy-peer-deps` is needed because `ngx-toastr` 20 still declares an Angular 21 peer dependency and has no Angular 22 release yet; a plain `npm install` stops on that peer conflict.

## What it does

- `/login`, `/register`, `/resetPassword`: sign in, sign up, and a three-step reset (request a code, verify it, set a new password).
- Everything else sits behind `authGuard`: `/home`, `/products`, `/categories`, `/brands`, `/details/:id`, `/cart`, `/wishList`, `/checkOut/:cartID`, `/allorders`. Without a saved token you are sent to `/login`.
- `my-http.interceptor.ts` adds the saved token as a `token` header on every outgoing request. `loading.interceptor.ts` shows and hides a global spinner around each request.
- Two pipes: `search` filters products by title, `sliceText` cuts text down to a word count.
- Search covers the whole catalogue, not just the page you are on: `ProductService.getAllProductsAllPages()` loads every page once (the API returns 56 products over 2 pages), search runs over that full list, and pagination is done in the browser over the filtered result.

## What is real vs demo

Real: every product, category, subcategory, brand, cart line, wishlist item and order comes from a live REST API at runtime, `https://ecommerce.routemisr.com`, a practice e-commerce API. Sign-up, sign-in and password reset are real requests too, so an account registered here exists on that server.

Demo: it is a practice API with practice catalogue data, and this is not a real store. Checkout asks the API for a Stripe Checkout session and sends the browser there (`window.open(response.session.url)`), so card details are typed on Stripe and never in this app. The return URL after payment is set in `src/app/services/cart.service.ts` to the live site, `https://freshcart-ahmed.vercel.app/`.

Auth is demo-grade on purpose: the token lives in `localStorage`, the guard only checks that a token exists, and `jwt-decode` reads the user id out of it on the client. Fine for a portfolio project, not a security model to copy.

The images in `src/assets/images` are static design assets bundled with the app (banners, logos, card marks), not data.

## Tests

```bash
npm test
```

16 Jasmine/Karma specs, headless Chrome, all passing:

- `guards/auth.guard.spec.ts`: lets a route through when a token is stored, blocks it and redirects to `/login` when it is not, and blocks again after the token is removed.
- `interceptor/my-http.interceptor.spec.ts`: sends the stored token as a `token` header, sends no header when nothing is stored, leaves other headers alone, and does not change the method or body.
- `interceptor/loading.interceptor.spec.ts`: shows the spinner while a request is open and hides it on success, on error, and once per request when two run in parallel.
- `services/product.service.spec.ts`: `getAllProductsAllPages()` returns a single page unchanged and fetches and concatenates every page in order.
- `pipes/search.pipe.spec.ts`: search is case-insensitive, spans the whole list rather than one page, and returns nothing when there is no match.

The Angular CLI placeholder component specs were removed; they only asserted that a component could be created.
