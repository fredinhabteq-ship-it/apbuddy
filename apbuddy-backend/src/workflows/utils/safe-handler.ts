import { defineSignal, setHandler } from '@temporalio/workflow';

/**
 * Helper factory that wraps setHandler and ignores signals once the workflow
 * is flagged as finished.  Pass a getter that returns true when the workflow
 * should ignore new signals (e.g. after completion).
 */
export function makeSafeHandler(finishedRef: () => boolean) {
  return function <T extends any[]>(
    signal: ReturnType<typeof defineSignal<T>>,
    fn: (...args: T) => void,
  ) {
    setHandler(signal, (...args: T) => {
      if (finishedRef()) return;
      fn(...args);
    });
  };
}
