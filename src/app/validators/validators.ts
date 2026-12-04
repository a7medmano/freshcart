import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Egyptian mobile number: 01[0125] followed by 8 digits. */
export const EG_PHONE = /^01[0125][0-9]{8}$/;

export function egyptianPhone(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    !control.value || EG_PHONE.test(control.value) ? null : { egPhone: true };
}

/** Puts a `notmatch` error on this control when it differs from its sibling `otherName` control. */
export function matchesSibling(otherName: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const other = control.parent?.get(otherName);
    return other && control.value !== other.value ? { notmatch: true } : null;
  };
}

/** Rejects values that are only whitespace. */
export function notBlank(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0
      ? { blank: true }
      : null;
}
