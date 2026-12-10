import { useState, useEffect, useCallback } from 'react';

const read = (key, fallback) => {
  try {
    const item = window.localStorage.getItem(key);
    return item === null ? fallback : JSON.parse(item);
  } catch {
    return fallback;
  }
};

/**
 * useState backed by localStorage (JSON-encoded), kept in sync across tabs.
 * The stored value is read synchronously on first render, so there is no
 * flash of the default value. `setValue` accepts a value or an updater.
 */
export const useLocalStorage = (key, initialValue) => {
  const [value, setStateValue] = useState(() => read(key, initialValue));

  const setValue = useCallback(
    (next) => {
      setStateValue((current) => {
        const resolved = typeof next === 'function' ? next(current) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          /* storage full or blocked: keep the in-memory value */
        }
        return resolved;
      });
    },
    [key]
  );

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === key) setStateValue(read(key, initialValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, initialValue]);

  return [value, setValue];
};
