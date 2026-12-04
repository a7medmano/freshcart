import { Page, Route } from '@playwright/test';

const API = 'https://ecommerce.routemisr.com';
const categories = ['Fruit', 'Drinks', 'Snacks', 'Dairy'];

export const products = Array.from({ length: 56 }, (_, i) => ({
  _id: `p${i + 1}`,
  title: i === 50 ? 'Zebra Striped Cookies' : `Product ${i + 1} ${categories[i % 4]}`,
  description: 'Mock product',
  price: String(10 + ((i * 7) % 90)),
  imageCover: '/assets/images/slide-1.jpeg',
  ratingsAverage: (3 + (i % 20) / 10).toFixed(1),
  category: { _id: `c${i % 4}`, name: categories[i % 4], slug: categories[i % 4].toLowerCase(), image: '' },
  images: [],
}));

export interface MockState {
  cart: { id: string; count: number }[];
  wishlist: string[];
  checkoutRequests: { url: string; body: any }[];
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });

/** Mocks the whole practice API in memory so the e2e run is deterministic and offline-safe. */
export async function mockApi(page: Page): Promise<MockState> {
  const state: MockState = { cart: [], wishlist: [], checkoutRequests: [] };
  const cartBody = () => ({
    status: 'success',
    message: 'Product added successfully to your cart',
    numOfCartItems: state.cart.length,
    data: {
      _id: 'cart1',
      totalCartPrice: state.cart.reduce((t, l) => t + l.count * Number(products.find((p) => p._id === l.id)!.price), 0),
      products: state.cart.map((l) => {
        const p = products.find((x) => x._id === l.id)!;
        return { count: l.count, price: Number(p.price), product: { _id: p._id, title: p.title, imageCover: p.imageCover } };
      }),
    },
  });

  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (method === 'OPTIONS') return json(route, {});

    if (path === '/api/v1/auth/signin') {
      const { email, password } = req.postDataJSON();
      return password === 'Abc12345' ? json(route, { message: 'success', token: `tok-${email}` }) : json(route, { message: 'Incorrect email or password' }, 401);
    }
    if (path === '/api/v1/products') {
      const pageNo = Number(url.searchParams.get('page') ?? 1);
      return json(route, { results: 40, metadata: { currentPage: pageNo, numberOfPages: 2 }, data: products.slice((pageNo - 1) * 40, pageNo * 40) });
    }
    if (path === '/api/v1/categories') return json(route, { data: categories.map((n, i) => ({ _id: `c${i}`, name: n, image: '' })) });
    if (path === '/api/v1/brands') return json(route, { data: [] });
    if (path === '/api/v2/cart' && method === 'GET') return state.cart.length ? json(route, cartBody()) : json(route, { message: 'No cart' }, 404);
    if (path === '/api/v2/cart' && method === 'POST') {
      const { productId } = req.postDataJSON();
      const line = state.cart.find((l) => l.id === productId);
      line ? line.count++ : state.cart.push({ id: productId, count: 1 });
      return json(route, cartBody());
    }
    const cartLine = path.match(/^\/api\/v2\/cart\/(.+)$/);
    if (cartLine && method === 'PUT') {
      state.cart.find((l) => l.id === cartLine[1])!.count = req.postDataJSON().count;
      return json(route, cartBody());
    }
    if (cartLine && method === 'DELETE') {
      state.cart = state.cart.filter((l) => l.id !== cartLine[1]);
      return json(route, cartBody());
    }
    if (path === '/api/v1/wishlist' && method === 'GET') {
      return json(route, { count: state.wishlist.length, data: products.filter((p) => state.wishlist.includes(p._id)) });
    }
    if (path === '/api/v1/wishlist' && method === 'POST') {
      state.wishlist.push(req.postDataJSON().productId);
      return json(route, { message: 'Product added successfully to your wishlist', data: state.wishlist });
    }
    const wish = path.match(/^\/api\/v1\/wishlist\/(.+)$/);
    if (wish && method === 'DELETE') {
      state.wishlist = state.wishlist.filter((id) => id !== wish[1]);
      return json(route, { message: 'removed', data: state.wishlist });
    }
    if (path.startsWith('/api/v1/orders/checkout-session/')) {
      state.checkoutRequests.push({ url: req.url(), body: req.postDataJSON() });
      return json(route, { status: 'success', session: { url: 'http://localhost:4300/allorders?paid=1' } });
    }
    return json(route, { message: 'not mocked' }, 404);
  });
  return state;
}

export async function signIn(page: Page) {
  await page.goto('/login');
  await page.locator('#email').fill('ahmed@example.com');
  await page.locator('#password').fill('Abc12345');
  await page.locator('form').getByRole('button', { name: 'Login' }).click();
  await page.waitForURL('**/home');
}
