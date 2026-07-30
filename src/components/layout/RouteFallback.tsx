import { Loader2 } from 'lucide-react';

/**
 * Shown while a lazily-loaded route chunk arrives (see the `lazy()` calls in App.tsx).
 * Deliberately quiet: on a warm cache the chunk is already there and this never paints, so
 * anything louder would read as a flash rather than as loading.
 */
export function RouteFallback() {
    return (
        <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Loading">
            <Loader2 size={24} className="animate-spin text-primary" />
        </div>
    );
}
