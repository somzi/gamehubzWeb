import { Lock, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

export interface TournamentTableRow {
    id: string;
    name: string;
    description?: string;
    hubName?: string;
    hubAvatarUrl?: string;
    status: 'live' | 'upcoming' | 'completed' | 'scheduled';
    date: string;
    region: string;
    prizePool: string;
    isPrivate?: boolean;
    badgeCount?: number;
}

const statusTone = {
    live: 'bg-live/[0.08] text-live',
    upcoming: 'bg-primary/[0.08] text-primary',
    scheduled: 'bg-warning/[0.1] text-warning',
    completed: 'bg-ink/[0.06] text-ink-3',
};

/** Catalogue table: the whole row opens the tournament; the name stays a real link for new tabs. */
export function TournamentTable({ rows, onOpen }: { rows: TournamentTableRow[]; onOpen?: (id: string) => void }) {
    const { t } = useTranslation();
    return <div className="web-panel overflow-x-auto" role="region" aria-label={t('common:nav.tournaments')} tabIndex={0}>
        <table className="desktop-table min-w-[760px]">
            <caption className="sr-only">{t('common:nav.tournaments')}</caption>
            <thead><tr>
                <th scope="col" className="w-[44%]">{t('profile:tournamentWord')}</th>
                <th scope="col">{t('web:redesign.status')}</th>
                <th scope="col">{t('web:redesign.date')}</th>
                <th scope="col">{t('web:redesign.region')}</th>
                <th scope="col" className="text-right">{t('web:redesign.prize')}</th>
            </tr></thead>
            <tbody>{rows.map((row, index) => {
                const prize = row.prizePool && !/undefined|null|NaN/.test(row.prizePool) ? row.prizePool : null;
                return <tr key={`${row.id}-${index}`} className="group relative">
                    <td className="align-middle">
                        <div className="flex items-center gap-4">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink/10 bg-background">{row.hubAvatarUrl ? <img src={row.hubAvatarUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Trophy size={18} className="text-ink-4" />}</span>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    {row.id
                                        // The ::after stretches the link across the row, so the whole line is clickable.
                                        ? <Link to={`/tournament/${row.id}`} onClick={event => { if (onOpen && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onOpen(row.id); } }} className="truncate text-[15px] font-semibold text-ink after:absolute after:inset-0 group-hover:text-primary">{row.name}</Link>
                                        : <span className="truncate text-[15px] font-semibold text-ink">{row.name}</span>}
                                    {row.isPrivate && <span title={t('tournament:form.visibilityPrivate')} aria-label={t('tournament:form.visibilityPrivate')}><Lock size={13} className="text-warning" /></span>}
                                    {!!row.badgeCount && <span className="rounded-md bg-destructive px-1.5 py-0.5 text-[11px] font-semibold text-white">{row.badgeCount > 99 ? '99+' : row.badgeCount}</span>}
                                </div>
                                <p className="mt-0.5 truncate text-[13px] text-ink-4">{row.hubName || t('common:app.officialHub')}{row.description && <span className="text-ink-5"> / </span>}{row.description && <span title={row.description}>{row.description}</span>}</p>
                            </div>
                        </div>
                    </td>
                    <td className="align-middle"><span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold', statusTone[row.status])}><span className={cn('h-1.5 w-1.5 rounded-full bg-current', row.status === 'live' && 'animate-pulse')} />{t(`common:status.${row.status}`)}</span></td>
                    <td className="whitespace-nowrap align-middle text-[13px] tabular-nums text-ink-2">{row.status === 'scheduled' ? t('common:app.opensOn', { date: row.date }) : row.date}</td>
                    <td className="align-middle text-[13px] text-ink-3">{row.region}</td>
                    <td className="whitespace-nowrap text-right align-middle">{prize ? <span className="stat-figure text-[22px] text-ink">{prize}</span> : <span className="text-ink-5">—</span>}</td>
                </tr>;
            })}</tbody>
        </table>
    </div>;
}
