import { test, expect } from 'bun:test';
import { allowedMonth, canCreate, monthNumber, paymentYear, samePlan } from './rules';

test('September–December belong to the first season year', () => {
  expect(paymentYear(2026, 9)).toBe(2026);
  expect(paymentYear(2026, 12)).toBe(2026);
});
test('January–August belong to the next year', () => {
  expect(paymentYear(2026, 1)).toBe(2027);
  expect(paymentYear(2026, 8)).toBe(2027);
});
test('only admin and super_admin may create payments', () => {
  expect(canCreate('admin')).toBe(true);
  expect(canCreate('super_admin')).toBe(true);
  expect(canCreate('reports_viewer')).toBe(false);
  expect(canCreate('coach')).toBe(false);
  expect(canCreate(null)).toBe(false);
});
test('learning has September–June, never July or August', () => {
  expect(allowedMonth('learning', 7)).toBe(false);
  expect(allowedMonth('learning', 8)).toBe(false);
  expect(allowedMonth('learning', 9)).toBe(true);
  expect(allowedMonth('learning', 6)).toBe(true);
  expect(allowedMonth('competition', 8)).toBe(true);
});
test('same month and plan block duplicates irrespective of month format', () => {
  expect(monthNumber('October')).toBe(monthNumber('10'));
  expect(samePlan('pack5', 'pack5')).toBe(true);
  expect(samePlan(null, '')).toBe(true);
  expect(samePlan('pack5', 'pack10')).toBe(false);
});