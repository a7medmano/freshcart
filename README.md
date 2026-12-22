# FreshCart

FreshCart is a full-stack demo store. Its Angular frontend uses an ASP.NET Core API for accounts, the catalogue, carts, wish lists, and orders. It is a portfolio project with seeded demo products, not a real shop.

## Live app

[Open FreshCart](https://freshcart-ng.vercel.app/)

## Stack

- Angular 22 standalone components, TypeScript 6, RxJS, and NgRx Signal Store
- Tailwind CSS 4 utilities with Sass-based component styles and design tokens, alongside Bootstrap 5.3, Font Awesome, and Angular service worker support
- ASP.NET Core 11 minimal API, Entity Framework Core, JWT authentication, and SQLite for local development
- PostgreSQL can be used for a deployed API; local runs use SQLite by default
- Jasmine/Karma unit tests and Playwright end-to-end tests

## Features

- Sign-up, sign-in, verification codes, password reset, and optional two-step sign-in
- Searchable product catalogue with category filters, sorting, and paging
- Persistent cart, wish list, and order history for a signed-in user
- Responsive layouts, an offline app shell, and a service-worker update flow

## API overview

Routes are grouped by purpose: `/api/v1/auth/*` for accounts and verification; `/api/v1/products`, `/api/v1/categories`, and `/api/v1/brands` for the catalogue; `/api/v2/cart/*` for cart changes; `/api/v1/wishlist/*` for saved products; `/api/v1/orders/*` for order creation and history; and `/api/health` for a service check.

## Run locally

Requirements: Node.js 22 with npm 10 and the .NET 11 SDK.

1. Start the API from the repository root. It uses the included SQLite configuration by default. Set `DATABASE_URL` only if you want to use a PostgreSQL database instead.

   ```bash
   dotnet run --project api
   ```

2. In a second terminal, install the frontend dependencies and start the Angular app:

   ```bash
   npm ci
   npm start
   ```

The local API launch profile and the Angular development environment use the same port. For deployed builds, the Angular production environment points to the configured production service.

## Build and tests

```bash
dotnet build api/FreshCart.Api.csproj
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
npm run e2e
```

The unit tests use Jasmine/Karma and require ChromeHeadless. End-to-end tests use Playwright and mock the API, so they do not create real accounts or orders.

## Project structure

- `src/`: Angular routes, components, stores, services, and assets
- `api/`: ASP.NET Core endpoints, authentication, database setup, and seed data
- `e2e/`: Playwright test cases and test helpers
- `docs/screenshots/`: desktop and mobile app captures
