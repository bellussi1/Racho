import { signal } from '@angular/core';

export function createDebouncedQuery(delay = 140) {
  const query = signal('');
  const applied = signal('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (value: string) => {
    query.set(value);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => applied.set(value), delay);
  };
  const reset = () => {
    if (timer) clearTimeout(timer);
    query.set('');
    applied.set('');
  };
  const dispose = () => {
    if (timer) clearTimeout(timer);
  };
  return { query, applied, set, reset, dispose };
}
