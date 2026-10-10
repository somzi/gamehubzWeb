import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Loader2, Smartphone } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import type { TournamentPhone, TournamentPhoneRequest } from '../../lib/tournamentVerificationPhones';
import { cn, formatLocalDateTime } from '../../lib/utils';

/**
 * A player in a result-verification tournament asks to move to a new phone; the organizer approves
 * or rejects it. Web port of gamehubz-mobile/src/components/modals/VerificationPhoneRequestCard.tsx.
 */
export function VerificationPhoneRequestCard({ request, onDecide, onOpenProfile }: {
    request: TournamentPhoneRequest;
    onDecide: (request: TournamentPhoneRequest, approve: boolean) => Promise<void>;
    onOpenProfile?: (userId: string) => void;
}) {
    const { t } = useTranslation('tournament');
    // The decision in flight: true = approving, false = rejecting, null = none.
    const [pending, setPending] = useState<boolean | null>(null);
    const [error, setError] = useState<string | null>(null);
    const busy = useRef(false);
    const decide = async (approve: boolean) => {
        if (busy.current) return;
        busy.current = true;
        setPending(approve);
        setError(null);
        try { await onDecide(request, approve); }
        catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : t('phoneRequests.failed')); }
        finally { busy.current = false; setPending(null); }
    };
    const label = (phone: TournamentPhone | null) => phone
        ? [phone.deviceModel, phone.platform === 'ios' ? 'iOS' : phone.platform === 'android' ? 'Android' : phone.platform].filter(Boolean).join(' · ')
        : t('phoneRequests.noPhone');

    return (
        <div className="mb-3 rounded-xl border border-warning/25 bg-warning/[0.04] p-4">
            <div className="flex flex-row items-center gap-2 mb-3">
                <Smartphone size={15} className="text-warning shrink-0" />
                <span className="flex-1 min-w-0 text-xs font-semibold text-warning truncate">{t('phoneRequests.title')}</span>
                <span className="text-[11px] text-ink-4 shrink-0">{formatLocalDateTime(request.requestedOn)}</span>
            </div>
            <button
                type="button"
                onClick={() => onOpenProfile?.(request.userId)}
                disabled={!onOpenProfile}
                className="w-full flex flex-row items-center gap-3 min-h-[44px] text-left rounded-lg enabled:hover:bg-ink/[0.03] transition-colors"
            >
                <PlayerAvatar name={request.username} src={request.avatarUrl ?? undefined} size="sm" />
                <span className="flex-1 min-w-0 text-base font-semibold text-ink truncate">{request.username}</span>
            </button>
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-ink/[0.04] p-3 my-3">
                <div className="min-w-0">
                    <p className="text-[11px] text-ink-4 mb-1">{t('phoneRequests.current')}</p>
                    <p className="text-sm font-medium text-ink-2 break-words">{label(request.activePhone)}</p>
                </div>
                <div className="min-w-0">
                    <p className="text-[11px] text-warning mb-1">{t('phoneRequests.requested')}</p>
                    <p className="text-sm font-semibold text-ink break-words">{label(request.requestedPhone)}</p>
                </div>
            </div>
            {request.otherAccounts.length > 0 && (
                <div className="mb-3">
                    <p className="text-xs font-semibold text-warning mb-1">{t('phoneRequests.possiblePlayers')}</p>
                    {request.otherAccounts.map(account => (
                        <button
                            key={account.userId}
                            type="button"
                            onClick={() => onOpenProfile?.(account.userId)}
                            disabled={!onOpenProfile}
                            className="w-full flex flex-row items-center gap-2 min-h-[40px] text-left rounded-lg enabled:hover:bg-ink/[0.03] transition-colors"
                        >
                            <PlayerAvatar name={account.username} src={account.avatarUrl ?? undefined} size="sm" />
                            <span className="flex-1 min-w-0 text-sm font-medium text-ink-2 truncate">{account.username}</span>
                            <ChevronRight size={14} className="text-ink-4 shrink-0" />
                        </button>
                    ))}
                </div>
            )}
            {!!error && <p role="alert" className="text-destructive text-sm mb-3">{error}</p>}
            <div className="flex flex-row gap-2">
                {([false, true] as const).map(approve => (
                    <button
                        key={String(approve)}
                        type="button"
                        disabled={pending !== null}
                        onClick={() => decide(approve)}
                        aria-busy={pending === approve}
                        className={cn(
                            'flex-1 h-10 rounded-lg flex items-center justify-center text-sm font-semibold transition-opacity disabled:opacity-60',
                            approve ? 'bg-primary text-primary-foreground hover:opacity-90' : 'bg-card border border-ink/15 text-ink-2 hover:border-ink/25 hover:text-ink',
                        )}
                    >
                        {pending === approve
                            ? <Loader2 size={16} className="animate-spin" />
                            : t(approve ? 'phoneRequests.approve' : 'phoneRequests.reject')}
                    </button>
                ))}
            </div>
        </div>
    );
}
