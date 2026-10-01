import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { COLORS } from '../../lib/theme';
import { getOptimizedCloudinaryUrl } from '../../lib/image';
import { getVideoPosterUrl, isVideoItem } from '../../lib/evidence';
import type { EvidenceItem } from '../../lib/evidence';

interface EvidenceThumbProps {
    item: EvidenceItem;
    width?: number;
    height?: number;
    onClick: () => void;
    className?: string;
}

/**
 * One tile in the evidence strip. Web port of gamehubz-mobile/src/components/match/EvidenceThumb.tsx.
 *
 * A clip is drawn as its own poster frame with a play badge rather than a generic icon, because a
 * row of identical black squares tells the organizer nothing about which clip is which. If the
 * provider can't give us a frame the tile degrades to a plain dark card with the badge, which is
 * still clickable and still obviously a video.
 */
export function EvidenceThumb({ item, width = 112, height = 160, onClick, className }: EvidenceThumbProps) {
    const { t } = useTranslation('match');
    const isVideo = isVideoItem(item);
    const poster = isVideo ? getVideoPosterUrl(item.url, 400) : getOptimizedCloudinaryUrl(item.url, 400);
    const [posterFailed, setPosterFailed] = useState(false);

    return (
        <button type="button" onClick={onClick} className={className} aria-label={t('evidence.evidence')}>
            <span className="relative block rounded-2xl overflow-hidden border border-white/5">
                {poster && !posterFailed ? (
                    <img
                        src={poster}
                        alt=""
                        loading="lazy"
                        onError={() => setPosterFailed(true)}
                        style={{ width, height, backgroundColor: COLORS.cardElevated }}
                        className="block object-cover"
                    />
                ) : (
                    <span className="block" style={{ width, height, backgroundColor: COLORS.cardElevated }} />
                )}

                {isVideo && (
                    <span className="absolute inset-0 flex items-center justify-center">
                        <span className="w-11 h-11 rounded-full bg-black/60 flex items-center justify-center border border-white/25 text-white">
                            <Play size={20} className="ml-0.5" fill="currentColor" />
                        </span>
                    </span>
                )}
            </span>
        </button>
    );
}
