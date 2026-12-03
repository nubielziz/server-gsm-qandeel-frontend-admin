// Tests for the shared service types: the five of them with their words, the kinds a supplier can have (no rent), and the two helpers that
// read the hidden types from the settings and work out the types on show.
import { describe, expect, it } from 'vitest';
import {
  hiddenServiceTypesOf,
  SERVICE_TYPES,
  shownServiceTypes,
  SUPPLIER_KINDS,
  TYPE_LABEL,
} from './serviceTypes';

describe('the types', () => {
  it('lists the five kinds in the order the console shows them, rent last', () => {
    expect(SERVICE_TYPES).toEqual(['imei', 'server', 'remote', 'file', 'rent']);
  });

  it('words each kind, and has a word for every kind of the list', () => {
    expect(TYPE_LABEL).toEqual({
      imei: 'IMEI',
      server: 'Server',
      remote: 'Remote',
      file: 'File',
      rent: 'Rent',
    });
    expect(Object.keys(TYPE_LABEL)).toEqual([...SERVICE_TYPES]);
  });

  it('gives a supplier four kinds: it has no rent kind', () => {
    expect(SUPPLIER_KINDS).toEqual(['imei', 'server', 'remote', 'file']);
  });
});

describe('hiddenServiceTypesOf', () => {
  it('is empty for a key that was never set or is not a list', () => {
    expect(hiddenServiceTypesOf(undefined)).toEqual([]);
    expect(hiddenServiceTypesOf(null)).toEqual([]);
    expect(hiddenServiceTypesOf('rent')).toEqual([]);
    expect(hiddenServiceTypesOf({ 0: 'rent' })).toEqual([]);
  });

  it('keeps known types only, once each, in the order of the list', () => {
    expect(hiddenServiceTypesOf(['rent', 'file', 'rent', 'ghost', 7])).toEqual(['file', 'rent']);
  });
});

describe('shownServiceTypes', () => {
  it('leaves the hidden types out and keeps the order', () => {
    expect(shownServiceTypes([])).toEqual(SERVICE_TYPES);
    expect(shownServiceTypes(['rent'])).toEqual(['imei', 'server', 'remote', 'file']);
    expect(shownServiceTypes(['imei', 'remote'])).toEqual(['server', 'file', 'rent']);
  });

  it('keeps every type when the list would hide them all: hiding is never a lock', () => {
    expect(shownServiceTypes(SERVICE_TYPES)).toEqual(SERVICE_TYPES);
  });
});
