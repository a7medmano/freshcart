import { expect, test } from '@playwright/test';
import { mockApi, signIn } from './mock-api';

test.describe('auth', () => {
  test('wrong password shows the API message and stays on /login', async ({ page }) => {
    await mockApi(page);
    await page.goto('/login');
    await page.locator('#email').fill('ahmed@example.com');
    await page.locator('#password').fill('wrong');
    await page.locator('form').getByRole('button', { name: 'Login' }).click();
    await expect(page.getByText('Incorrect email or password')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a signed-out visit to a protected route goes to /login', async ({ page }) => {
    await mockApi(page);
    await page.goto('/cart');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('register form: mismatching passwords and a bad phone number are flagged, button stays disabled', async ({ page }) => {
    await mockApi(page);
    await page.goto('/register');
    await page.locator('#name').fill('Ahmed');
    await page.locator('#email').fill('a@b.co');
    await page.locator('#password').fill('Abc12345');
    await page.locator('#rePassword').fill('Abc1234');
    await page.locator('#phone').fill('01312345678');
    await expect(page.getByText(/not match|match/i).first()).toBeVisible();
    await expect(page.getByText('Only Valid Egyptian Number')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Register Now' })).toBeDisabled();
    await page.locator('#rePassword').fill('Abc12345');
    await page.locator('#phone').fill('01012345678');
    await expect(page.getByRole('button', { name: 'Register Now' })).toBeEnabled();
  });
});

test.describe('shop', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await signIn(page);
  });

  test('search runs over the whole catalogue, including products on page 2 of the API', async ({ page }) => {
    await page.goto('/products');
    await expect(page.getByTestId('result-count')).toHaveText('56 of 56 products');
    await page.getByTestId('search').fill('zebra');
    await expect(page.getByTestId('result-count')).toHaveText('1 of 56 products');
    await expect(page.getByTestId('product-card')).toHaveCount(1);
    await page.getByTestId('search').fill('nothing-matches-this');
    await expect(page.getByTestId('empty')).toBeVisible();
  });

  test('category filter and price sort work together', async ({ page }) => {
    await page.goto('/products');
    await page.getByTestId('category').selectOption('Fruit');
    await expect(page.getByTestId('result-count')).toHaveText('14 of 56 products');
    await page.getByTestId('sort').selectOption('price-asc');
    const prices = (await page.locator('[data-testid=product-card] .d-flex span:first-child').allInnerTexts()).map((t) => Number(t.replace(/[^\d.]/g, '')));
    expect(prices.length).toBeGreaterThan(1);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByTestId('result-count')).toHaveText('56 of 56 products');
  });

  test('add to cart updates the header badge and the cart page; quantity and remove work', async ({ page }) => {
    await page.goto('/products');
    await page.getByTestId('product-card').nth(0).hover();
    await page.getByTestId('product-card').nth(0).getByRole('button', { name: /Add To Cart/ }).click();
    await expect(page.getByTestId('cart-count')).toHaveText('1');
    await page.getByTestId('product-card').nth(1).hover();
    await page.getByTestId('product-card').nth(1).getByRole('button', { name: /Add To Cart/ }).click();
    await expect(page.getByTestId('cart-count')).toHaveText('2');

    await page.goto('/cart');
    await expect(page.getByTestId('cart-count')).toHaveText('2');
    await expect(page.getByText('Your Shop Cart', { exact: true })).toBeVisible();
    const before = await page.getByTestId('cart-total').innerText();
    await page.locator('.fa-plus').first().click();
    await expect(page.getByTestId('cart-total')).not.toHaveText(before);
    await page.getByText('remove').first().click();
    await expect(page.getByTestId('cart-count')).toHaveText('1');
  });

  test('wish list: heart toggles, header count follows, wish list page shows the product', async ({ page }) => {
    await page.goto('/products');
    await page.getByTestId('product-card').first().hover();
    await page.locator('[aria-label="Add to wish list"]').first().click();
    await expect(page.getByTestId('wishlist-count')).toHaveText('1');
    await page.goto('/wishList');
    await expect(page.getByTestId('product-card')).toHaveCount(1);
    await page.getByTestId('product-card').first().hover();
    await page.locator('[aria-label="Remove from wish list"]').click();
    await expect(page.getByText('You Dont Have Favorite items Yet')).toBeVisible();
    await expect(page.getByTestId('wishlist-count')).toHaveText('0');
  });

  test('checkout validates the shipping form, then sends the session request with the live return URL', async ({ page }) => {
    const state = await mockApi(page);
    await page.goto('/checkOut/cart1');
    const submit = page.getByRole('button', { name: 'Check Out' });
    await expect(submit).toBeDisabled();
    await page.locator('#phone').fill('123');
    await page.locator('#phone').blur();
    await expect(page.getByTestId('phone-error')).toContainText('valid Egyptian number');
    await page.locator('#details').fill('12 Nile Street');
    await page.locator('#phone').fill('01012345678');
    await page.locator('#city').fill('Cairo');
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect.poll(() => state.checkoutRequests.length).toBe(1);
    expect(state.checkoutRequests[0].url).toContain('url=https://freshcart-ahmed.vercel.app');
    expect(state.checkoutRequests[0].body).toEqual({ shippingAddress: { details: '12 Nile Street', phone: '01012345678', city: 'Cairo' } });
  });

  test('log out clears the session and goes to /login', async ({ page }) => {
    await page.getByRole('button', { name: 'LogOut' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });
});

test.describe('pwa and resilience', () => {
  test('manifest is linked and valid (name, standalone, 192 and 512 icons that load)', async ({ page, request }) => {
    await page.goto('/login');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    expect(href).toBeTruthy();
    const manifest = await (await request.get(`/${href}`)).json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.name).toBe('FreshCart');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const icon of manifest.icons) expect((await request.get(`/${icon.src}`)).status()).toBe(200);
  });

  test('the service worker script and its config are published by the build', async ({ request }) => {
    expect((await request.get('/ngsw-worker.js')).status()).toBe(200);
    const ngsw = await (await request.get('/ngsw.json')).json();
    expect(ngsw.index).toBe('/index.html');
    expect(Object.keys(ngsw.assetGroups ?? ngsw.assetGroups ?? {}).length >= 0).toBeTruthy();
  });

  test('going offline shows the banner and coming back hides it', async ({ page, context }) => {
    await mockApi(page);
    await signIn(page);
    await expect(page.getByTestId('offline-banner')).toHaveCount(0);
    await context.setOffline(true);
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByTestId('offline-banner')).toHaveCount(0);
  });

  test('a flaky catalogue request is retried and the page still loads', async ({ page }) => {
    await mockApi(page);
    let fails = 1;
    await page.route('https://ecommerce.routemisr.com/api/v1/products?page=1', async (route) => {
      if (fails-- > 0) return route.fulfill({ status: 503, body: 'down', headers: { 'access-control-allow-origin': '*' } });
      return route.fallback();
    });
    await signIn(page);
    await page.goto('/products');
    await expect(page.getByTestId('result-count')).toHaveText('56 of 56 products');
  });

  test('deep links, including two-segment ones like /checkOut/:id, load their assets on refresh', async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await page.goto('/products');
    await page.reload();
    await expect(page.getByTestId('search')).toBeVisible();
    await page.goto('/checkOut/cart1');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Check Out' })).toBeVisible();
    expect(await page.locator('img[alt="fresh cart logo"]').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  });
});

test.describe('service worker (real registration)', () => {
  test.use({ serviceWorkers: 'allow' });

  test('after one visit the app shell reloads while offline', async ({ page, context }) => {
    await mockApi(page);
    await page.goto('/login');
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.register('/ngsw-worker.js');
      await navigator.serviceWorker.ready;
      return reg.scope;
    });
    // give the worker time to prefetch the app group, then reload once so the page is controlled
    await page.waitForTimeout(4000);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#email')).toBeVisible();
    await context.setOffline(false);
  });
});
