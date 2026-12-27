import { useCallback, useRef, useState } from "react";

/**
 * Prevents duplicate async submissions using a synchronous ref lock paired
 * with reactive `isPending` state for disabling buttons and dialogs.
 */
export function useSubmitLock() {
  const [isPending, setIsPending] = useState(false);
  const lockRef = useRef(false);

  const runWithLock = useCallback(async (fn) => {
    if (lockRef.current) return undefined;
    lockRef.current = true;
    setIsPending(true);
    try {
      return await fn();
    } finally {
      lockRef.current = false;
      setIsPending(false);
    }
  }, []);

  return { isPending, runWithLock };
}
