import { SearchPipe } from './search.pipe';
import { Product } from '../interfaces/product';

const pipe = new SearchPipe();
const catalogue = [
  { title: 'iPhone 15' },
  { title: 'Samsung Galaxy' },
  { title: 'iphone case' },
] as Product[];

describe('SearchPipe', () => {
  it('returns every item when the term is empty', () => {
    expect(pipe.transform(catalogue, '').length).toBe(3);
  });

  it('matches across the whole catalogue, not just one page', () => {
    const matches = pipe.transform(catalogue, 'iphone');
    expect(matches.length).toBe(2);
    expect(matches.map((p) => p.title)).toEqual(['iPhone 15', 'iphone case']);
  });

  it('is case insensitive', () => {
    expect(pipe.transform(catalogue, 'SAMSUNG').length).toBe(1);
  });

  it('returns nothing when there is no match', () => {
    expect(pipe.transform(catalogue, 'nokia').length).toBe(0);
  });
});
