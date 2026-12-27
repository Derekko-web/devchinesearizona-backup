'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

// Keep submissions disabled until React can intercept POST and send JSON.
export function useFormReady() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
