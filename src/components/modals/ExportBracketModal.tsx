import i18n from '../../i18n';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, ChevronRight, FileText, ListOrdered } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ExportBracketModalProps {
    onCsvSelect?: (dataset: 'standings' | 'matches') => void;
    includeScheduleOption?: boolean;
    includeStandingsOption?: boolean;
    visible: boolean;
    onClose: () => void;
    /** Called with the chosen mode, after the sheet has dismissed. */
    onSelect: (includeSchedule: boolean) => void;
}

function ExportOption({
    icon,
    title,
    subtitle,
    accent,
    accentBg,
    accentBorder,
    badge,
    onClick,
}: {
    icon: ReactNode;
    title: string;
    subtitle: string;
    accent: string;
    accentBg: string;
    accentBorder: string;
    badge?: string;
    onClick: () => void;
}) {
    useTranslation();
    return (
        <button
            type="button"
            onClick={onClick}
            className="w-full flex flex-row items-center gap-4 rounded-2xl border p-4 mb-3 text-left transition-transform active:scale-[0.99] hover:brightness-125"
            style={{ backgroundColor: accentBg, borderColor: accentBorder }}
        >
            <span
                className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center border"
                style={{ backgroundColor: `${accent}1F`, borderColor: `${accent}33`, color: accent }}
            >
                {icon}
            </span>

            <span className="flex-1 min-w-0">
                <span className="flex flex-row items-center gap-2">
                    <span className="text-white text-[15px] font-semibold truncate">{title}</span>
                    {badge && (
                        <span
                            className="shrink-0 px-2 py-0.5 rounded-full border text-[9px] font-extrabold tracking-[0.6px]"
                            style={{ backgroundColor: `${accent}22`, borderColor: `${accent}44`, color: accent }}
                        >
                            {badge}
                        </span>
                    )}
                </span>
                <span className="block text-slate-400 text-xs mt-1 leading-4">{subtitle}</span>
            </span>

            <ChevronRight size={18} className="text-slate-500 shrink-0" />
        </button>
    );
}

/**
 * Web port of gamehubz-mobile/src/components/modals/ExportBracketModal.tsx.
 *
 * Lets the organiser pick what the exported PDF contains: the standings/bracket only, or the full
 * report with every round's schedule + results. Only shown when the tournament actually has a
 * group/league stage the schedule applies to — see `scheduleAffectsExport` on the details page.
 *
 * Bottom sheet on phones (as on mobile), centered dialog from `sm` up.
 */
export function ExportBracketModal({ visible, onClose, onSelect, onCsvSelect, includeScheduleOption = true, includeStandingsOption = true }: ExportBracketModalProps) {
    const { t } = useTranslation('tournament');
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    const choose = (includeSchedule: boolean) => {
        onClose();
        onSelect(includeSchedule);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={t('export.title')}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div
                className={cn(
                    'relative w-full sm:max-w-md bg-card border-t sm:border border-white/[0.08]',
                    'rounded-t-[32px] sm:rounded-2xl px-5 pt-3 pb-6 animate-scale-in',
                )}
            >
                {/* Grab handle — phone only, where this is a sheet. */}
                <span aria-hidden className="sm:hidden block mx-auto w-10 h-1 rounded-full bg-white/15 mb-4" />

                <div className="flex flex-row items-center gap-3 mb-5 px-1 pt-1">
                    <span className="w-10 h-10 shrink-0 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                        <FileText size={20} />
                    </span>
                    <div className="flex-1 min-w-0">
                        <h2 className="text-white text-lg font-semibold truncate">{t('export.title')}</h2>
                        <p className="text-slate-500 text-xs mt-0.5 truncate">{t('export.subtitle')}</p>
                    </div>
                </div>

                <ExportOption
                    icon={<ListOrdered size={24} />}
                    title={t('export.standingsBracket')}
                    subtitle={t('export.standingsBracketSub')}
                    accent="#94A3B8"
                    accentBg="rgba(255,255,255,0.02)"
                    accentBorder="rgba(255,255,255,0.08)"
                    onClick={() => choose(false)}
                />

                {includeScheduleOption && <ExportOption
                    icon={<CalendarDays size={24} />}
                    title={t('export.withSchedule')}
                    subtitle={t('export.withScheduleSub')}
                    accent="#10B981"
                    accentBg="rgba(16,185,129,0.06)"
                    accentBorder="rgba(16,185,129,0.22)"
                    badge={i18n.t("web:copy.detailed")}
                    onClick={() => choose(true)}
                />}
                {onCsvSelect && (['standings', 'matches'] as const).filter(dataset => dataset !== 'standings' || includeStandingsOption).map(dataset => <ExportOption key={dataset} icon={<FileText size={24} />} title={t(dataset === 'standings' ? 'export.rankingsCsv' : 'export.resultsCsv')} subtitle="CSV" accent="#94A3B8" accentBg="rgba(255,255,255,0.02)" accentBorder="rgba(255,255,255,0.08)" onClick={() => { onClose(); onCsvSelect(dataset); }} />)}

                <button
                    type="button"
                    onClick={onClose}
                    className="w-full h-14 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mt-1 text-white font-bold text-[15px] hover:bg-white/[0.08] transition-colors"
                >
                    {t('common:cancel')}
                </button>
            </div>
        </div>
    );
}
