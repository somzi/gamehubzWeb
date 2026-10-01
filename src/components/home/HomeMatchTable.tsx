import { useTranslation } from 'react-i18next';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { MatchCheckInSummary } from '../match/MatchCheckInSummary';
import { MatchDeadlineBar } from '../match/MatchTimingStrip';
import { formatLocalDateTime } from '../../lib/utils';
import { normalizeBestOf } from '../../lib/series';
import type { MatchOverviewDto } from '../../types/dashboard';

export function HomeMatchTable({ matches, pending, onOpen }: { matches: MatchOverviewDto[]; pending?: boolean; onOpen: (match: MatchOverviewDto) => void }) {
    const { t } = useTranslation();
    return <div className="web-panel relative overflow-x-auto" role="region" aria-label={t(pending ? 'home:needsAttention' : 'home:activeMatches')} tabIndex={0}>
        <table className="desktop-table home-match-table min-w-[620px]">
            <caption className="sr-only">{t(pending ? 'home:needsAttention' : 'home:activeMatches')}</caption>
            <thead><tr><th scope="col" className="w-[34%]">{t('profile:opponent')}</th><th scope="col" className="w-[28%]">{t('profile:tournamentWord')}</th><th scope="col">{t(pending ? 'match:timing.deadline' : 'match:timing.matchTime')}</th><th scope="col"><span className="sr-only">{t('web:homeWorkspace.openMatch')}</span></th></tr></thead>
            <tbody>{matches.map((match, index) => {
                const bestOf = normalizeBestOf(match.bestOf);
                const hasId = !!(match.id || match.matchId);
                return <tr key={match.id || match.matchId || index}>
                    <td>
                        <div className="flex items-center gap-3">
                            <PlayerAvatar name={match.opponentName} src={match.opponentAvatarUrl} size="sm" />
                            <div className="min-w-0"><button type="button" disabled={!hasId} onClick={() => onOpen(match)} className="text-left font-semibold text-ink hover:text-primary disabled:opacity-60">{match.opponentName}</button>
                                {match.opponentNickname && match.opponentNickname.toLowerCase() !== match.opponentName?.toLowerCase() && <p className="mt-1 text-xs text-ink-4">{match.opponentNickname}</p>}
                                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-4">{bestOf > 1 && <span className="rounded bg-ink/[0.06] px-1.5 py-0.5 font-semibold text-ink-3">BO{bestOf}</span>}{!!match.unreadMessages && match.unreadMessages > 0 && <span className="inline-flex items-center gap-1.5 text-primary" title={t('web:homeWorkspace.unreadMessages', { count: match.unreadMessages })}><MessageCircle size={12} />{match.unreadMessages > 99 ? '99+' : match.unreadMessages}</span>}</div>
                            </div>
                        </div>
                        {match.checkIn && <MatchCheckInSummary state={match.checkIn} />}
                    </td>
                    <td>{match.tournamentId ? <Link to={`/tournament/${match.tournamentId}`} className="text-sm font-medium leading-5 text-ink-2 hover:text-primary">{match.tournamentName}</Link> : <span className="text-sm font-medium leading-5 text-ink-2">{match.tournamentName}</span>}<p className="mt-1 text-xs text-ink-4">{match.hubName}</p></td>
                    <td>{!pending && <p className="mb-2 text-sm font-medium tabular-nums text-ink">{formatLocalDateTime(match.scheduledTime)}</p>}{match.roundDeadline ? <MatchDeadlineBar deadline={match.roundDeadline} variant="inline" showLabel={!pending} /> : pending && <span className="text-xs text-ink-4">{t('match:timing.notSet')}</span>}</td>
                    <td><button type="button" disabled={!hasId} onClick={() => onOpen(match)} aria-label={t('web:homeWorkspace.openAgainst', { name: match.opponentName })} title={t(pending ? 'match:card.setAvailability' : 'web:homeWorkspace.openMatch')} className="ml-auto flex h-8 w-8 items-center justify-center rounded-md border border-ink/10 text-ink-3 transition-colors hover:border-primary/30 hover:bg-primary/[0.06] hover:text-primary disabled:opacity-30"><ArrowUpRight size={17} /></button></td>
                </tr>;
            })}</tbody>
        </table>
    </div>;
}
