import { FormControl, FormGroup } from '@angular/forms';
import { egyptianPhone, matchesSibling, notBlank } from './validators';

describe('validators', () => {
  it('accepts Egyptian mobile numbers and rejects others', () => {
    const v = egyptianPhone();
    expect(v(new FormControl('01012345678'))).toBeNull();
    expect(v(new FormControl('01312345678'))).toEqual({ egPhone: true });
    expect(v(new FormControl('0101234'))).toEqual({ egPhone: true });
    expect(v(new FormControl(''))).toBeNull();
  });

  it('flags a re-typed password that differs and clears when it matches', () => {
    const form = new FormGroup({
      password: new FormControl('Abc12345'),
      rePassword: new FormControl('', [matchesSibling('password')]),
    });
    form.get('rePassword')!.updateValueAndValidity();
    expect(form.get('rePassword')!.errors).toEqual({ notmatch: true });
    form.get('rePassword')!.setValue('Abc12345');
    expect(form.get('rePassword')!.errors).toBeNull();
  });

  it('rejects whitespace-only text', () => {
    expect(notBlank()(new FormControl('   '))).toEqual({ blank: true });
    expect(notBlank()(new FormControl('Cairo'))).toBeNull();
    expect(notBlank()(new FormControl(''))).toBeNull();
  });
});
