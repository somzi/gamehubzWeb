import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LockKeyhole, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../../lib/api';
import { normalizeTournamentOverview, type TournamentOverview } from '../../types/tournament';
import { formatLocalDateTime } from '../../lib/utils';

export function JoinByCodeModal({ visible, onClose, tournamentId, onVerified, confirmLabel }: {
    visible: boolean; onClose: () => void; tournamentId?: string;
    onVerified?: (code: string) => Promise<void> | void; confirmLabel?: string;
}) {
    const { t } = useTranslation('tournament');
    const { t: tc } = useTranslation('common');
    const navigate = useNavigate();
    const [code, setCode] = useState('');
    const [preview, setPreview] = useState<TournamentOverview | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const generation = useRef(0);
    useEffect(() => { generation.current++; setCode(''); setPreview(null); setError(null); setBusy(false); }, [visible, tournamentId]);
    useEffect(() => {
        if (!visible) return;
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [visible, busy, onClose]);
    const resolve = async () => {
        if (code.length !== 6 || busy) return;
        const version = ++generation.current;
        setBusy(true); setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.RESOLVE_JOIN_CODE, { method: 'POST', body: JSON.stringify({ code }) });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.message || data.Message || t('joinCode.invalid'));
            const next = normalizeTournamentOverview(data.result ?? data.Result ?? data);
            if (tournamentId && next.id.toLowerCase() !== tournamentId.toLowerCase()) throw new Error(t('joinCode.otherTournament'));
            if (version === generation.current) setPreview(next);
        } catch (err) { if (version === generation.current) setError(getErrorMessage(err)); }
        finally { if (version === generation.current) setBusy(false); }
    };
    const confirm = async () => {
        if (!preview || busy) return;
        if (!onVerified) { onClose(); navigate(`/tournament/${encodeURIComponent(preview.id)}`, { state: { joinCode: code } }); return; }
        setBusy(true);
        try { await onVerified(code); onClose(); }
        catch (err) { setError(getErrorMessage(err)); }
        finally { setBusy(false); }
    };
    if (!visible) return null;
    return <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('joinCode.title')}>
        <button type="button" className="absolute inset-0 cursor-default" aria-label={tc('close')} onClick={busy ? undefined : onClose} />
        <div className="relative w-full max-w-md bg-background border border-white/10 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between gap-3 items-center mb-4"><LockKeyhole className="text-primary" /><h2 className="text-lg font-bold text-white flex-1">{t('joinCode.title')}</h2><button type="button" aria-label={tc('close')} disabled={busy} onClick={onClose}><X className="text-slate-400" /></button></div>
            {preview ? <div className="space-y-4">
                <div className="rounded-2xl border border-primary/20 p-4 bg-primary/5"><h3 className="text-white font-semibold text-xl">{preview.name}</h3><p className="text-slate-400 text-sm mt-1">{preview.hubName}</p><p className="text-slate-500 text-sm mt-2">{preview.numberOfParticipants ?? 0} / {preview.maxPlayers}</p></div>
                {preview.registrationOpensAt && <p className="text-sm text-slate-400">{t('joinCode.opensAt', { date: formatLocalDateTime(String(preview.registrationOpensAt)) })}</p>}
                <p className="text-xs text-primary">{t('joinCode.codeApplied', { code: `${code.slice(0, 3)} ${code.slice(3)}` })}</p>
                <Button className="w-full" onClick={confirm} loading={busy}>{onVerified ? confirmLabel || t('joinCode.join') : t('joinCode.open')}</Button>
                <button type="button" disabled={busy} onClick={() => { setPreview(null); setCode(''); setError(null); }} className="w-full text-sm text-slate-400">{t('joinCode.tryAnother')}</button>
            </div> : <form onSubmit={e => { e.preventDefault(); void resolve(); }} className="space-y-4">
                <p className="text-sm text-slate-400">{t('joinCode.previewSubtitle')}</p>
                <input autoFocus inputMode="numeric" autoComplete="off" maxLength={7} value={code} disabled={busy} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }} aria-label={t('joinCode.title')} placeholder="000 000" className="w-full h-16 rounded-2xl bg-white/5 border border-white/10 text-white text-center text-3xl tracking-[.3em] font-semibold outline-none focus:border-primary/50" />
                <Button type="submit" className="w-full" disabled={code.length !== 6} loading={busy}>{t('joinCode.previewTitle')}</Button>
            </form>}
            {error && <p role="alert" className="text-destructive text-sm mt-4">{error}</p>}
        </div>
    </div>;
}
