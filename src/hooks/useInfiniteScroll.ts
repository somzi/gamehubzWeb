import { useEffect, useRef, useState } from 'react';

/**
 * Web replacement for FlatList's `onEndReached`. Returns a ref to put on a sentinel
 * element at the bottom of a list; when it scrolls into view, `onLoadMore` fires.
 *
 * `enabled` should be `hasNextPage && !isFetchingNextPage` so the observer stays idle
 * while a page is already in flight or the list is exhausted.
 */
export function useInfiniteScroll<T extends HTMLElement = HTMLDivElement>(
    onLoadMore: () => void,
    enabled: boolean,
    { rootMargin = '400px' }: { rootMargin?: string } = {},
) {
    const sentinelRef = useRef<T | null>(null);
    // Keep the latest callback without re-creating the observer on every render.
    const callbackRef = useRef(onLoadMore);
    callbackRef.current = onLoadMore;

    useEffect(() => {
        const el = sentinelRef.current;
        if (!el || !enabled) return;

        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) callbackRef.current();
            },
            { rootMargin },
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [enabled, rootMargin]);

    return sentinelRef;
}

/**
 * Debounce a value — keeps a search box responsive while the react-query key lags
 * behind, so every keystroke doesn't open a request. Mirrors the inline debounce the
 * mobile list screens use.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), delayMs);
        return () => clearTimeout(t);
    }, [value, delayMs]);

    return debounced;
}
