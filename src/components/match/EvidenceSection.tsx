import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, Images, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';

interface EvidenceSectionProps {
    /** Screenshots already on the match. */
    uploadedCount?: number;
    /** Screenshots picked locally but not sent yet. */
    pendingCount?: number;
    /** Opens the picker. Omit for viewers who can't attach anything — the Add pill disappears. */
    onAdd?: () => void;
    /** Controlled so the host can pop the section open right after a pick. */
    open: boolean;
    onToggle: (next: boolean) => void;
    children: ReactNode;
    className?: string;
}

/**
 * Collapsed-by-default evidence block. Web port of
 * gamehubz-mobile/src/components/match/EvidenceSection.tsx.
 *
 * The gallery + upload dropzone is the tallest thing on the match screen and is empty most of the
 * time, which pushed everything below it (notably "Need Help?") off screen. Collapsed it costs one
 * row — but the Add pill stays on that row, so attaching a screenshot is still one click and the
 * summary line spells out what the section is for. Clicking Add opens the picker *and* expands, so
 * the picked shots are visible where they landed.
 */
export function EvidenceSection({
    uploadedCount = 0,
    pendingCount = 0,
    onAdd,
    open,
    onToggle,
    children,
    className,
}: EvidenceSectionProps) {
    const { t } = useTranslation('match');
    // Collapsed-state recap: what's here, or — when there's nothing — what it's for.
    const summary = pendingCount > 0
        ? t('evidence.readyToUpload', { count: pendingCount })
        : uploadedCount > 0
            ? t('evidence.attached', { count: uploadedCount })
            : t('evidence.addScreenshots');

    return (
        <div className={cn('rounded-[20px] bg-card/60 border border-white/[0.05] overflow-hidden', className)}>
            <div className="flex flex-row items-center gap-2.5 p-3.5">
                <button
                    type="button"
                    onClick={() => onToggle(!open)}
                    aria-expanded={open}
                    className="flex flex-row items-center gap-2.5 flex-1 min-w-0 text-left hover:opacity-80 transition-opacity"
                >
                    <span className="w-8 h-8 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 text-primary">
                        <Images size={15} />
                    </span>
                    <span className="flex-1 min-w-0 mr-1">
                        <span className="flex flex-row items-center gap-2">
                            <span className="text-[11px] font-semibold text-white uppercase tracking-[2px]">{t('evidence.evidence')}</span>
                            {uploadedCount > 0 && (
                                <span className="bg-white/[0.06] px-2 py-0.5 rounded-full text-[9px] font-semibold text-slate-400">
                                    {uploadedCount}
                                </span>
                            )}
                        </span>
                        <span
                            className={cn(
                                'block text-[10px] font-medium mt-0.5 truncate',
                                pendingCount > 0 ? 'text-warning' : 'text-slate-500',
                            )}
                        >
                            {summary}
                        </span>
                    </span>
                </button>

                {onAdd && (
                    <button
                        type="button"
                        onClick={() => { onToggle(true); onAdd(); }}
                        className="shrink-0 flex flex-row items-center bg-primary/10 border border-primary/20 px-2.5 py-1.5 rounded-xl hover:bg-primary/20 transition-colors"
                    >
                        <Plus size={14} className="text-primary" />
                        <span className="text-[10px] font-semibold text-primary ml-1 uppercase tracking-wider">{t('evidence.add')}</span>
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => onToggle(!open)}
                    aria-label={t('evidence.evidence')}
                    className="shrink-0 text-slate-600 hover:text-slate-400 transition-colors"
                >
                    {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
            </div>

            {open && <div className="px-3.5 pb-3.5 animate-fade-in">{children}</div>}
        </div>
    );
}
