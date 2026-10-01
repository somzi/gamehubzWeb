import { useTranslation } from 'react-i18next';
import { PlayCircle, X } from 'lucide-react';
import { COLORS } from '../../lib/theme';
import type { PreparedEvidence } from '../../lib/evidence';

interface PendingEvidenceStripProps {
    files: PreparedEvidence[];
    onRemove: (uri: string) => void;
    size?: number;
}

/**
 * The picked-but-not-yet-sent row. Web port of
 * gamehubz-mobile/src/components/match/PendingEvidenceStrip.tsx.
 *
 * Clips get a card with a play badge rather than a frame from the file: this tile lives for the few
 * seconds between picking and uploading, and the badge plus the container name say what it is. The
 * real poster appears in the gallery after upload.
 */
export function PendingEvidenceStrip({ files, onRemove, size = 80 }: PendingEvidenceStripProps) {
    const { t } = useTranslation('common');
    return (
        <div className="flex flex-row gap-3 overflow-x-auto pb-1 pt-1.5 pr-1.5">
            {files.map((file, index) => (
                <div key={file.uri + index} className="relative shrink-0 mb-2">
                    <span className="block rounded-2xl overflow-hidden border border-white/5" style={{ width: size, height: size }}>
                        {file.isVideo ? (
                            <span
                                className="w-full h-full flex flex-col items-center justify-center text-white"
                                style={{ backgroundColor: COLORS.cardElevated }}
                            >
                                <PlayCircle size={26} />
                                <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-wider mt-1">
                                    {file.type.split('/')[1] ?? 'video'}
                                </span>
                            </span>
                        ) : (
                            <img src={file.uri} alt="" style={{ width: size, height: size }} className="object-cover" />
                        )}
                    </span>
                    <button
                        type="button"
                        onClick={() => onRemove(file.uri)}
                        aria-label={t('remove')}
                        className="absolute -top-1.5 -right-1.5 bg-red-500 w-5 h-5 rounded-full flex items-center justify-center border-2 border-background-deep text-white shadow-sm"
                    >
                        <X size={10} />
                    </button>
                </div>
            ))}
        </div>
    );
}
