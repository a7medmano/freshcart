# FreshCart

Built: 2026

An e-commerce front end in Angular: browse products, search, categories, brands, cart, wishlist, checkout and order history, all against a practice REST API.

Live: https://freshcart-ng.vercel.app/

## Screenshots

Live demo: https://freshcart-ng.vercel.app/

Captured while signed in to a demo account. Everything past the login page needs an account.

<p>
  <img src="docs/screenshots/home-desktop.webp" alt="FreshCart home page on desktop" width="48%" />
  <img src="docs/screenshots/products-desktop.webp" alt="FreshCart products page on desktop" width="48%" />
</p>
<p>
  <img src="docs/screenshots/products-mobile.webp" alt="FreshCart products page on a phone" width="24%" />
</p>

## Stack

- Angular 22.3, standalone components, signals, lazy-loaded routes, no NgModules. Application builder (`@angular/build:application`).
- TypeScript 6.0, RxJS 7.8
- **State: NgRx Signal Store** (`@ngrx/signals`): `CartStore`, `WishlistStore` and `CatalogueStore` in `src/app/stores/`
- **Tailwind CSS 4**: utilities only, all prefixed `tw:` and loaded without Tailwind's preflight, so Bootstrap keeps the base styles and the existing design is unchanged. Used for the new toolbar and the offline banner.
- **PWA**: `@angular/service-worker`, web manifest, 192/512 icons, offline app shell and cached catalogue
- Bootstrap 5.3 and Font Awesome for the existing layout and icons
- ngx-pagination, ngx-owl-carousel-o, ngx-spinner, ngx-toastr
- Tests: Jasmine + Karma (unit), Playwright (end to end)

## Architecture

- **Signal Store.** One store per concern, read by every page. The header badges, the cart page and every "Add to cart" button share `CartStore`, so there is no manual count syncing any more. Store methods are `rxMethod`s: the cart uses `concatMap` (rapid clicks all go through, in order), loading uses `switchMap` (a newer request cancels an older one).
- **Advanced RxJS.** Search is debounced (`debounceTime(250)`, `distinctUntilChanged`) into the store; the catalogue is loaded once with `forkJoin` over every API page; `takeUntilDestroyed` cleans up subscriptions; errors are handled per stream with `catchError` so one failed request never kills a store.
- **HTTP interceptors** (functional, `src/app/interceptor/`): `auth` adds the `token` header, `loading` drives the spinner, `error` signs you out on an expired token (401 on a signed-in request), `retry` retries failed GETs twice with exponential backoff (300 ms, 600 ms) on network errors and 5xx.
- **Reactive forms.** Typed forms (`NonNullableFormBuilder`) with shared validators in `src/app/validators/`: Egyptian phone number, password confirmation that follows the password field, whitespace-only rejection. Login submits once (it used to fire twice). Checkout is now validated before it sends anything.
- **Product card** is one shared component used on Home, Products and the Wish list.

## What it does

- `/login`, `/register`, `/resetPassword`: sign in, sign up, and a three-step reset (request a code, verify it, set a new password).
- Everything else sits behind `authGuard`: `/home`, `/products`, `/categories`, `/brands`, `/details/:id`, `/cart`, `/wishList`, `/checkOut/:cartID`, `/allorders`. Without a saved token you are sent to `/login`.
- Interceptors: see Architecture above.
- Products page: debounced search, category filter, sort (default, price up/down, best rated) and a result count, all over the full catalogue. The `search` and `sliceText` pipes are still in the repo.
- Search covers the whole catalogue, not just the page you are on: `ProductService.getAllProductsAllPages()` loads every page once (the API returns 56 products over 2 pages), `CatalogueStore` filters that full list, and pagination is done in the browser over the filtered result.

## What is real vs demo

Real: every product, category, subcategory, brand, cart line, wishlist item and order comes from a live REST API at runtime, `https://ecommerce.routemisr.com`, a practice e-commerce API. Sign-up, sign-in and password reset are real requests too, so an account registered here exists on that server.

Demo: it is a practice API with practice catalogue data, and this is not a real store. Checkout asks the API for a Stripe Checkout session and sends the browser there (`window.open(response.session.url)`), so card details are typed on Stripe and never in this app. The return URL after payment is set in `src/app/services/cart.service.ts` to the live site, `https://freshcart-ng.vercel.app/`.

Auth is demo-grade on purpose: the token lives in `localStorage`, the guard only checks that a token exists, and `jwt-decode` reads the user id out of it on the client. Fine for a portfolio project, not a security model to copy.

The images in `src/assets/images` are static design assets bundled with the app (banners, logos, card marks), not data.

## Tests

```bash
npm test                 # unit: Jasmine + Karma, headless Chrome
npm run e2e              # builds, then Playwright against the production build
```

Set `CHROME_BIN` if Chrome is not found. The e2e run serves `dist/fresh-cart` on port 4300 (`e2e/serve.mjs`) and mocks the REST API in memory (`e2e/mock-api.ts`), so it is deterministic and never touches the live API or a real account.

**36 unit specs** (all passing): auth guard; the four interceptors (token header, spinner, 401 sign-out, retry with backoff, no retry on 404 or POST); `ProductService` paging; the `search` pipe; the validators; and the three stores (cart, wishlist, catalogue).

**15 Playwright tests** (all passing): login error and route protection, register validation, search across both API pages, category filter plus sort, add to cart with header badge, quantity and remove, wish list toggle, checkout validation and the Stripe session request with the live return URL, log out, manifest and icons, service worker script, offline banner, retry of a failing request, deep links on refresh (including `/checkOut/:id`), and a real service worker registration that reloads the app shell while offline.

Not covered: the real Stripe page and the real API's behaviour (mocked in e2e), and installing the PWA on a phone.
