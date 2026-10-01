import { useEffect } from 'react';

/** Keep keyboard focus and page scrolling inside the topmost modal, including nested dialogs. */
export function DialogAccessibility() {
    useEffect(() => {
        let top: HTMLElement | null = null;
        let lastFocused = document.activeElement as HTMLElement | null;
        const returnFocus = new Map<HTMLElement, HTMLElement | null>();
        const initialOverflow = document.body.style.overflow;
        const controls = (element: HTMLElement) => [...element.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')]
            .filter(control => !control.matches(':disabled') && control.tabIndex >= 0 && control.getClientRects().length > 0 && control.getAttribute('aria-hidden') !== 'true');
        const initialControl = (element: HTMLElement) => {
            const items = controls(element);
            return items.find(control => control.matches('input, textarea, select')) ?? items[0] ?? element;
        };
        const findTop = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], dialog[open]')]
            .filter(element => element.getClientRects().length > 0)
            .sort((a, b) => (a.tagName === 'DIALOG' ? 10000 : Number.parseInt(getComputedStyle(a).zIndex) || 0) - (b.tagName === 'DIALOG' ? 10000 : Number.parseInt(getComputedStyle(b).zIndex) || 0)).at(-1) ?? null;
        const reconcile = () => {
            const next = findTop();
            if (next === top) return;
            const previous = top;
            if (next && !returnFocus.has(next)) returnFocus.set(next, lastFocused);
            top = next;
            document.body.style.overflow = top ? 'hidden' : initialOverflow;
            if (previous && (!previous.isConnected || previous !== next && !previous.getClientRects().length)) {
                const restore = returnFocus.get(previous);
                returnFocus.delete(previous);
                if (restore?.isConnected && (!top || top.contains(restore))) restore.focus({ preventScroll: true });
            }
            if (top && !top.contains(document.activeElement)) initialControl(top).focus({ preventScroll: true });
            lastFocused = document.activeElement as HTMLElement | null;
        };
        const onFocus = (event: FocusEvent) => {
            reconcile();
            const target = event.target as HTMLElement;
            if (top && !top.contains(target)) { (controls(top)[0] ?? top).focus({ preventScroll: true }); return; }
            lastFocused = target;
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Tab' || !top) return;
            const items = controls(top);
            if (!items.length) { event.preventDefault(); return; }
            const index = items.indexOf(document.activeElement as HTMLElement);
            if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1)?.focus(); }
            else if (!event.shiftKey && (index === items.length - 1 || index < 0)) { event.preventDefault(); items[0].focus(); }
        };
        const observer = new MutationObserver(reconcile);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class', 'style'] });
        document.addEventListener('focusin', onFocus);
        document.addEventListener('keydown', onKey, true);
        reconcile();
        return () => { observer.disconnect(); document.removeEventListener('focusin', onFocus); document.removeEventListener('keydown', onKey, true); document.body.style.overflow = initialOverflow; };
    }, []);
    return null;
}
