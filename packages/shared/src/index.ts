export type ISODateTime = string & { readonly __brand: 'ISODateTime' };

export function toISODateTime(value: Date): ISODateTime {
  return value.toISOString() as ISODateTime;
}
