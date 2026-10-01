import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock } from 'lucide-react';
import { useServerClockOffset } from '../../hooks/useServerClockOffset';
import { dateLocale } from '../../i18n';
import { parseUtcDate } from '../../lib/utils';
import type { MatchCheckInState } from './MatchCheckInPanel';

export interface MatchCheckInOverview extends MatchCheckInState {
    enabled: boolean;
    graceMinutes?: number | null;
    isHome?: boolean | null;
}

/** The card opens the full ready check, while this line keeps the running deadline visible. */
export function MatchCheckInSummary({ state, tone = 'default' }: { state: MatchCheckInOverview; tone?: 'default' | 'scoreboard' }) {
    const { t } = useTranslation('match');
    const offset = useServerClockOffset();
    const [clock, setClock] = useState(Date.now());
    const now = clock + offset;
    const both = !!state.homeCheckedInOn && !!state.awayCheckedInOn;
    const opens = state.checkInOpensAt ? parseUtcDate(state.checkInOpensAt).getTime() : null;
    const end = state.checkInDeadline ? parseUtcDate(state.checkInDeadline).getTime() : null;
    const waiting = opens != null && now < opens;
    useEffect(() => {
        if (!state.enabled || both || end == null || now >= end) return;
        const timer = window.setInterval(() => setClock(Date.now()), waiting ? Math.min(60_000, Math.max(1000, opens! - now)) : 1000);
        return () => window.clearInterval(timer);
    }, [state.enabled, both, end, waiting, opens]);
    if (!state.enabled || end == null) return null;
    const mine = state.isHome === true ? state.homeCheckedInOn : state.isHome === false ? state.awayCheckedInOn : null;
    const seconds = Math.max(0, Math.ceil((end - now) / 1000));
    const onBoard = tone === 'scoreboard';
    return <span className={`flex gap-2 items-center text-[13px] font-semibold ${onBoard ? 'text-mint' : 'text-primary mt-3'}`}>
        {both || mine ? <CheckCircle2 size={14} /> : <Clock size={14} />}
        <span>{both ? t('checkIn.bothReady') : waiting ? t('checkIn.opensAt', { time: new Date(opens!).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : seconds === 0 ? t('checkIn.settling') : mine ? t('checkIn.opponentTurn') : t('checkIn.yourTurn')}</span>
        {!both && !waiting && seconds > 0 && <span className={`ml-auto tabular-nums ${onBoard ? (seconds <= 60 ? 'text-[#FF8A9B]' : 'text-[#FFC266]') : seconds <= 60 ? 'text-destructive' : 'text-warning'}`}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>}
    </span>;
}
