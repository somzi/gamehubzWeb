import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

export interface InboxCardSide {
    username?: string | null;
    avatarUrl?: string | null;
    /** Team-tournament sub-matches only — shown under the player's name. */
    teamName?: string | null;
}

interface AdminInboxMatchCardProps {
    /** warning = help request (amber), primary = pending approval (emerald). */
    tone: 'warning' | 'primary';
    /** Context line, e.g. "Group E · Round 4". */
    eyebrow: string;
    /** Right side of the context line, e.g. when the help was requested. */
    meta?: string | null;
    home: InboxCardSide;
    away: InboxCardSide;
    /** When set, renders the proposed score between the players instead of "vs". */
    proposedScore?: { home: number | null; away: number | null } | null;
    /** Rendered lucide icon for the footer strip. */
    footerIcon: ReactNode;
    /** e.g. "Requested by" / "Reported by". */
    footerLabel: string;
    footerName: string;
    ctaLabel: string;
    onClick: () => void;
}

const TONES = {
    warning: { hex: '#F59E0B', footerBg: 'bg-warning/10', ctaText: 'text-warning' },
    primary: { hex: '#10B981', footerBg: 'bg-primary/10', ctaText: 'text-primary' },
} as const;

function SideColumn({ side }: { side: InboxCardSide }) {
    useTranslation();
    return (
        <div className="flex-1 min-w-0 flex flex-col items-center px-1">
            <PlayerAvatar src={side.avatarUrl || undefined} name={side.username || i18n.t("common:player")} size="md" />
            <span className="text-[13px] font-bold text-white mt-2 text-center truncate max-w-full">
                {side.username || i18n.t("common:app.tbd")}
            </span>
            {side.teamName ? (
                <span className="text-[10px] font-semibold text-slate-500 mt-0.5 text-center truncate max-w-full">
                    {side.teamName}
                </span>
            ) : null}
        </div>
    );
}

/**
 * One match in an admin inbox (help requests / pending approvals): symmetric player columns around
 * a "vs" or proposed-score centerpiece, context eyebrow on top, and a tinted footer strip carrying
 * the who + the call to action. Web port of
 * gamehubz-mobile/src/components/modals/AdminInboxMatchCard.tsx.
 */
export function AdminInboxMatchCard({
    tone,
    eyebrow,
    meta,
    home,
    away,
    proposedScore,
    footerIcon,
    footerLabel,
    footerName,
    ctaLabel,
    onClick,
}: AdminInboxMatchCardProps) {
    useTranslation();
    const t = TONES[tone];

    return (
        <button
            type="button"
            onClick={onClick}
            className="w-full mb-3 rounded-[24px] overflow-hidden bg-card border border-white/[0.06] text-left transition-transform active:scale-[0.99] hover:border-white/[0.12]"
        >
            {/* Eyebrow */}
            <div className="flex flex-row items-center justify-between px-4 pt-3.5 pb-1 gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[1.5px] truncate" style={{ color: t.hex }}>
                    {eyebrow}
                </span>
                {meta ? <span className="text-[10px] font-bold text-slate-500 shrink-0">{meta}</span> : null}
            </div>

            {/* Players */}
            <div className="flex flex-row items-start px-4 py-3">
                <SideColumn side={home} />

                <div className="flex flex-col items-center justify-center px-1 pt-3 shrink-0">
                    {proposedScore ? (
                        <span className="flex flex-row items-baseline">
                            <span className="text-2xl font-semibold text-white">{proposedScore.home ?? '—'}</span>
                            <span className="text-base font-semibold text-white/20 mx-1.5">:</span>
                            <span className="text-2xl font-semibold text-white">{proposedScore.away ?? '—'}</span>
                        </span>
                    ) : (
                        <span className="bg-white/5 py-1 px-2.5 rounded-lg border border-white/10 text-[8px] text-slate-500 font-semibold uppercase tracking-widest">
                            VS
                        </span>
                    )}
                </div>

                <SideColumn side={away} />
            </div>

            {/* Footer strip */}
            <div className={cn('flex flex-row items-center gap-2 px-4 py-2.5', t.footerBg)}>
                <span className="shrink-0" style={{ color: t.hex }}>{footerIcon}</span>
                <span className="text-[11px] text-slate-400 flex-1 min-w-0 truncate">
                    {footerLabel} <span className="font-bold text-slate-200">{footerName}</span>
                </span>
                <span className={cn('flex flex-row items-center gap-1 shrink-0 text-[11px] font-semibold uppercase tracking-wider', t.ctaText)}>
                    {ctaLabel}
                    <ChevronRight size={12} />
                </span>
            </div>
        </button>
    );
}
