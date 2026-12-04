import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: router }],
    });
    localStorage.clear();
  });

  afterEach(() => localStorage.clear());

  it('lets the route through when a token is stored', () => {
    localStorage.setItem('token', 'a-token');
    const allowed = TestBed.runInInjectionContext(() => authGuard({} as any, {} as any));
    expect(allowed).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('blocks the route and redirects to /login when no token is stored', () => {
    const allowed = TestBed.runInInjectionContext(() => authGuard({} as any, {} as any));
    expect(allowed).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('blocks again after the token is removed', () => {
    localStorage.setItem('token', 'a-token');
    expect(TestBed.runInInjectionContext(() => authGuard({} as any, {} as any))).toBeTrue();
    localStorage.removeItem('token');
    expect(TestBed.runInInjectionContext(() => authGuard({} as any, {} as any))).toBeFalse();
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });
});
