const API = import.meta.env.VITE_API_URL ?? '/api';

export async function api(path, options) {
  let response;
  try {
    response = await fetch(`${API}${path}`, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('The API did not respond.');
  }
  if (!response.ok) {
    // The dev server answers 5xx itself when FastAPI is not running.
    const body = await response.json().catch(() => null);
    const detail = typeof body?.detail === 'string' ? body.detail : body?.detail?.[0]?.msg;
    throw new Error(detail ?? `The API did not respond (HTTP ${response.status}).`);
  }
  return response.json();
}

export const number = (value) => Number(value).toLocaleString('en-US');
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// `max` is the largest value the API accepts. The range the model learned from comes from /model.
export const FIELDS = [
  { key: 'Months', label: 'Months subscribed', short: 'Tenure', max: 120, step: 1, unit: (v) => `${v} mo` },
  { key: 'Monthly_Bill', label: 'Monthly bill', short: 'Monthly bill', max: 10000, step: 0.01, sliderStep: 1, prefix: '$', unit: (v) => `$${v}` },
  { key: 'Complaints', label: 'Complaints', short: 'Complaints', max: 1000, step: 1, unit: (v) => v },
  { key: 'Support_Calls', label: 'Support calls', short: 'Support calls', max: 1000, step: 1, unit: (v) => v },
];

export function fieldError(field, raw) {
  if (String(raw).trim() === '') return 'Enter a number.';
  const value = Number(raw);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < 0 || value > field.max) return `Enter a value from 0 to ${number(field.max)}.`;
  if (field.step === 1 && !Number.isInteger(value)) return 'Enter a whole number.';
  return '';
}
