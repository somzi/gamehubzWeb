import { ArrowUpRight, Lock, Trophy } from 'lucide-react';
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

const statusColor = { live: 'text-rose-300', upcoming: 'text-primary', scheduled: 'text-amber-300', completed: 'text-slate-400' };

/** A single record spans the same desktop columns as a populated catalogue. */
export function TournamentTable({ rows, onOpen }: { rows: TournamentTableRow[]; onOpen?: (id: string) => void }) {
    const { t } = useTranslation();
    return <div className="overflow-x-auto rounded-lg border border-white/10" role="region" aria-label={t("common:nav.tournaments")} tabIndex={0}>
        <table className="desktop-table min-w-[760px]">
            <caption className="sr-only">{t('common:nav.tournaments')}</caption>
            <thead><tr>
                <th scope="col" className="w-[42%]">{t('profile:tournamentWord')}</th>
                <th scope="col">{t('web:redesign.status')}</th>
                <th scope="col">{t('web:redesign.date')}</th>
                <th scope="col">{t('web:redesign.region')}</th>
                <th scope="col" className="text-right">{t('web:redesign.prize')}</th>
            </tr></thead>
            <tbody>{rows.map((row, index) => <tr key={`${row.id}-${index}`}>
                <td>
                    <div className="flex items-center gap-4">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.025]">{row.hubAvatarUrl ? <img src={row.hubAvatarUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Trophy size={17} className="text-slate-400" />}</span>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2.5">
                                {row.id ? <Link to={`/tournament/${row.id}`} onClick={event => { if (onOpen && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onOpen(row.id); } }} className="inline-flex items-center gap-2 font-medium text-white hover:text-primary">{row.name}<ArrowUpRight size={14} className="shrink-0 text-slate-500" /></Link> : <span className="font-medium text-white">{row.name}</span>}
                                {row.isPrivate && <span title={t('tournament:form.visibilityPrivate')} aria-label={t('tournament:form.visibilityPrivate')}><Lock size={12} className="text-amber-300" /></span>}
                                {!!row.badgeCount && <span className="rounded bg-destructive px-1.5 text-xs text-white">{row.badgeCount > 99 ? '99+' : row.badgeCount}</span>}
                            </div>
                            <p className="mt-1.5 text-xs text-slate-500">{row.hubName || t('common:app.officialHub')}</p>
                            {row.description && <p className="mt-1.5 line-clamp-1 text-xs text-slate-400" title={row.description}>{row.description}</p>}
                        </div>
                    </div>
                </td>
                <td><span className={cn('inline-flex items-center gap-2 whitespace-nowrap text-xs', statusColor[row.status])}><span className="h-1.5 w-1.5 rounded-full bg-current" />{t(`common:status.${row.status}`)}</span></td>
                <td className="whitespace-nowrap text-xs text-slate-300">{row.status === 'scheduled' ? t('common:app.opensOn', { date: row.date }) : row.date}</td>
                <td className="text-xs text-slate-400">{row.region}</td>
                <td className="whitespace-nowrap text-right font-medium tabular-nums text-primary">{row.prizePool && !/undefined|null|NaN/.test(row.prizePool) ? row.prizePool : '—'}</td>
            </tr>)}</tbody>
        </table>
    </div>;
}
