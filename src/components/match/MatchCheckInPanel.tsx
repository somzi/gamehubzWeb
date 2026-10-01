import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { authenticatedFetch, ENDPOINTS } from '../../lib/api';
import { parseUtcDate } from '../../lib/utils';
import { dateLocale } from '../../i18n';
import { useServerClockOffset } from '../../hooks/useServerClockOffset';
import { Button } from '../ui/Button';

export interface MatchCheckInState {
    homeCheckedInOn?: string | null;
    awayCheckedInOn?: string | null;
    checkInOpensAt?: string | null;
    checkInDeadline?: string | null;
}

export function MatchCheckInPanel({ matchId, state, scheduledTimeIso, isHome, homeLabel, awayLabel, graceMinutes, onCheckedIn }: {
    matchId: string; state: MatchCheckInState; scheduledTimeIso?: string | null;
    isHome: boolean | null; homeLabel: string; awayLabel: string;
    graceMinutes?: number | null; onCheckedIn: (state: MatchCheckInState) => void;
}) {
    const { t } = useTranslation('match');
    const offset = useServerClockOffset();
    const [clock, setClock] = useState(Date.now());
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const now = clock + offset;
    const opens = state.checkInOpensAt ? parseUtcDate(state.checkInOpensAt).getTime() : scheduledTimeIso ? parseUtcDate(scheduledTimeIso).getTime() - 15 * 60_000 : null;
    const deadline = state.checkInDeadline ? parseUtcDate(state.checkInDeadline).getTime() : null;
    const both = !!state.homeCheckedInOn && !!state.awayCheckedInOn;
    const phase = deadline != null && now >= deadline ? 'expired' : opens != null && now < opens ? 'waiting' : 'open';
    const mine = isHome === null ? null : isHome ? state.homeCheckedInOn : state.awayCheckedInOn;
    useEffect(() => {
        if (both || phase === 'expired') return;
        const id = window.setInterval(() => setClock(Date.now()), phase === 'waiting' ? Math.min(60_000, Math.max(1000, (opens ?? now) - now)) : 1000);
        return () => window.clearInterval(id);
    }, [both, phase]);
    const ready = async () => {
        if (busy || mine || isHome === null || phase !== 'open') return;
        setBusy(true); setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.MATCH_CHECK_IN(matchId), { method: 'POST' });
            const raw = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(raw.message || raw.Message || t('checkIn.failed'));
            onCheckedIn({ homeCheckedInOn: raw.homeCheckedInOn ?? raw.HomeCheckedInOn ?? null, awayCheckedInOn: raw.awayCheckedInOn ?? raw.AwayCheckedInOn ?? null, checkInOpensAt: raw.checkInOpensAt ?? raw.CheckInOpensAt ?? state.checkInOpensAt, checkInDeadline: raw.checkInDeadline ?? raw.CheckInDeadline ?? state.checkInDeadline });
        } catch (err) { setError(err instanceof Error ? err.message : t('checkIn.failed')); }
        finally { setBusy(false); }
    };
    const seconds = Math.max(0, Math.ceil(((deadline ?? now) - now) / 1000));
    const stamp = (value: number) => new Date(value).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return <section className="mb-5 rounded-xl bg-pine p-5 text-white shadow-float">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-mint">{phase === 'expired' && !both && <Loader2 size={16} className="animate-spin" />}{both ? t('checkIn.bothReady') : phase === 'expired' ? t('checkIn.settling') : t('checkIn.title')}</h3>
        {both ? <p className="mt-2 text-sm text-white/70">{t('checkIn.bothReadyTail')}</p> : phase === 'waiting' ? <p className="mt-2 text-sm text-white/70">{t('checkIn.opensAt', { time: stamp(opens!) })}</p> : <>
            {phase === 'open' && deadline != null && <p className={`stat-figure mt-3 text-[56px] ${seconds < 60 ? 'text-[#FF8A9B]' : 'text-mint'}`}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>}
            <div className="mt-4 space-y-2 border-t border-white/10 pt-4">{[{ label: homeLabel, at: state.homeCheckedInOn, you: isHome === true }, { label: awayLabel, at: state.awayCheckedInOn, you: isHome === false }].map((side, index) => <div key={index} className="flex items-center gap-2 text-sm"><span className={side.at ? 'text-mint' : 'text-white/35'}>{side.at ? <CheckCircle2 size={16} /> : <Circle size={16} />}</span><span className="flex-1 truncate text-white/90">{side.label} {side.you && t('checkIn.youSuffix')}</span><span className="text-xs text-white/50">{side.at ? t('checkIn.readyAt', { time: parseUtcDate(side.at).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) }) : t('checkIn.notReady')}</span></div>)}</div>
            {phase === 'open' && isHome !== null && !mine && <Button className="mt-4 w-full bg-mint text-pine hover:bg-[#82EEC3]" loading={busy} onClick={ready}>{t('checkIn.cta')}</Button>}
            <p className="mt-3 text-xs leading-5 text-white/55">{phase === 'expired' ? t('checkIn.hintSettling') : mine ? t('checkIn.hintWaitingOpponent') : t('checkIn.hintNobodyYet', { count: graceMinutes ?? 10 })}</p>
        </>}
        {error && <p role="alert" className="mt-3 text-sm text-[#FF8A9B]">{error}</p>}
    </section>;
}
