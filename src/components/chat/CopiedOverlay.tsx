import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';

/**
 * How far the pill may spill past the bubble on each side. A short message ("ok", "gg") makes a
 * bubble narrower than the pill itself; the overlay is absolutely positioned, so widening it past
 * the bubble costs nothing in layout and keeps "Copied" on one line, centred on the bubble.
 */
const OVERHANG = 60;

/**
 * Transient "Copied" pill drawn over a chat bubble after a copy. Web port of
 * gamehubz-mobile/src/components/chat/CopiedOverlay.tsx. Absolutely positioned, so the flash never
 * reflows the message list.
 */
export function CopiedOverlay() {
    const { t } = useTranslation('common');
    return (
        <span
            aria-live="polite"
            className="absolute flex items-center justify-center pointer-events-none animate-fade-in"
            style={{ top: 0, bottom: 0, left: -OVERHANG, right: -OVERHANG }}
        >
            <span className="flex flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-white/10">
                <CheckCircle2 size={13} className="text-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-widest text-white whitespace-nowrap">
                    {t('app.copied')}
                </span>
            </span>
        </span>
    );
}
