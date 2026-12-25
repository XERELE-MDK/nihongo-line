import { useLayoutEffect } from 'react';
import { go } from './util.ts';

/** Where long lists were left, so that closing an item comes back to the same row. */
const left = new Map<string, number>();
export const leave = (list: string, to: string) => {
  left.set(list, scrollY);
  go(to);
};
export const useReturn = (list: string) =>
  useLayoutEffect(() => {
    scrollTo(0, left.get(list) ?? 0);
    left.delete(list);
  }, [list]);
