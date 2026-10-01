import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { isVideoItem } from '../../lib/evidence';
import type { EvidenceItem } from '../../lib/evidence';

interface EvidencePreviewModalProps {
    item: EvidenceItem | null;
    onClose: () => void;
}

/**
 * Fullscreen viewer for one piece of evidence, image or clip. Web port of
 * gamehubz-mobile/src/components/match/EvidencePreviewModal.tsx — expo-video becomes a plain
 * <video controls>, which every browser can play for the MP4 Cloudinary serves.
 */
export function EvidencePreviewModal({ item, onClose }: EvidencePreviewModalProps) {
    const { t } = useTranslation('common');

    useEffect(() => {
        if (!item) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [item, onClose]);

    if (!item) return null;

    return (
        <div
            className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 animate-fade-in"
            role="dialog"
            aria-modal="true"
        >
            <button type="button" aria-label={t('close')} className="absolute inset-0 cursor-default" onClick={onClose} />
            <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="absolute top-6 right-6 z-10 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20 text-white hover:bg-white/20 transition-colors"
            >
                <X size={24} />
            </button>

            {isVideoItem(item) ? (
                // Evidence is opened to settle an argument, so it starts on its own rather than
                // making the organizer hunt for a play button after already clicking the tile.
                <video
                    key={item.url}
                    src={item.url}
                    controls
                    autoPlay
                    playsInline
                    className="relative max-w-full max-h-full"
                />
            ) : (
                <img src={item.url} alt="" className="relative max-w-full max-h-full object-contain" />
            )}
        </div>
    );
}
