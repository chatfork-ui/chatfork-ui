import { useEffect, type RefObject } from 'react';

/** Grows a textarea to fit its content; `scrollHeight` is read only after height reset. */
export function useAutoResize(ref: RefObject<HTMLTextAreaElement | null>, value: string): void {
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [ref, value]);
}
