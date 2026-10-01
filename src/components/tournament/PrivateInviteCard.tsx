import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Copy, LockKeyhole, RefreshCw, Share2 } from 'lucide-react';
import { apiClient, ENDPOINTS, getErrorMessage } from '../../lib/api';
import { shareLink } from '../../lib/share';
import { Button } from '../ui/Button';
import { ConfirmationModal } from '../modals/ConfirmationModal';

export function PrivateInviteCard({ tournamentId, tournamentName }: { tournamentId: string; tournamentName: string }) {
    const { t } = useTranslation('tournament');
    const { t: tc } = useTranslation('common');
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const query = useQuery({ queryKey: ['tournament-join-code', tournamentId], queryFn: async () => {
        const { data } = await apiClient.get(ENDPOINTS.GET_TOURNAMENT_JOIN_CODE(tournamentId));
        const raw = data.result ?? data.Result ?? data;
        return String(raw.joinCode ?? raw.JoinCode ?? '');
    } });
    const regenerate = async () => {
        setBusy(true); setMessage(null);
        try { await apiClient.post(ENDPOINTS.REGENERATE_TOURNAMENT_JOIN_CODE(tournamentId)); await query.refetch(); setConfirm(false); }
        catch (error) { setMessage(getErrorMessage(error)); }
        finally { setBusy(false); }
    };
    const code = query.data;
    return <section className="rounded-xl border border-primary/20 bg-primary/[0.04] p-6">
        <h2 className="flex items-center gap-2 desktop-section-title"><LockKeyhole size={18} className="text-primary" />{t('invite.title')}</h2>
        <p className="text-sm text-ink-3 mt-2">{t('invite.subtitle')}</p>
        {query.isError || query.fetchStatus === 'paused' ? <Button variant="ghost" onClick={() => query.refetch()}>{tc('retry')}</Button> : <p className="stat-figure my-5 text-[48px] tracking-[0.14em] text-primary">{code ? `${code.slice(0, 3)} ${code.slice(3)}` : '…'}</p>}
        <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="secondary" disabled={!code} onClick={async () => { try { await navigator.clipboard.writeText(code!); setMessage(t('invite.copied')); } catch { setMessage(tc('error')); } }}><Copy size={14} />{t('invite.copyCode')}</Button>
            <Button size="sm" variant="secondary" disabled={!code} onClick={async () => { const result = await shareLink({ title: tournamentName, description: `${tournamentName} · ${code}`, url: `${window.location.origin}/tournament/${encodeURIComponent(tournamentId)}?code=${encodeURIComponent(code!)}` }); if (result === 'failed') setMessage(tc('error')); }}><Share2 size={14} />{tc('share.shareLink')}</Button>
            <Button size="sm" variant="ghost" disabled={!code || busy} onClick={() => setConfirm(true)}><RefreshCw size={14} />{t('invite.newCode')}</Button>
        </div>
        {message && <p role="status" className="text-sm text-ink-3 mt-3">{message}</p>}
        <ConfirmationModal visible={confirm} onClose={() => setConfirm(false)} onConfirm={regenerate} isLoading={busy} title={t('invite.newCodeConfirmTitle')} message={t('invite.newCodeConfirmMessage')} confirmText={t('invite.newCode')} isDestructive stacked />
    </section>;
}
