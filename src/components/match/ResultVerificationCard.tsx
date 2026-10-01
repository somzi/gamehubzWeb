import { useTranslation } from 'react-i18next';
import { Loader2, ShieldCheck } from 'lucide-react';
import type { VerificationPanel } from '../../lib/resultVerification';
import { isVerified } from '../../lib/resultVerification';
import { formatLocalDateTime } from '../../lib/utils';
import { EvidenceThumb } from './EvidenceThumb';
import type { EvidenceItem } from '../../lib/evidence';
import { Button } from '../ui/Button';

export function ResultVerificationCard({ panel, loading, failed, onRefresh, onPreview }: {
    panel?: VerificationPanel | null; loading: boolean; failed: boolean;
    onRefresh: () => void; onPreview: (item: EvidenceItem) => void;
}) {
    const { t } = useTranslation('match');
    const { t: tw } = useTranslation('web');
    const { t: tc } = useTranslation('common');
    return <section className="border border-white/10 rounded-2xl p-4 mb-5 bg-white/[0.03]">
        <h3 className="text-white font-semibold flex gap-2 items-center"><ShieldCheck size={18} className="text-primary" />{t('verification.title')}</h3>
        {loading ? <Loader2 className="animate-spin text-primary mt-3" /> : failed ? <p role="alert" className="text-destructive text-sm mt-3">{t('verification.genericFailed')}</p> : <>
            {panel?.reportBlocked && <p className="text-sm text-warning mt-3">{tw('verification.mobileRequired')}</p>}
            <div className="space-y-4 mt-4">{panel?.records.map((record, index) => <div key={record.id ?? `${record.userId}-${index}`} className="border-t border-white/5 pt-3">
                <div className="flex justify-between items-center gap-3"><span className="text-slate-200 font-bold">{record.username}</span><span className={isVerified(record) ? 'text-primary text-xs' : 'text-slate-500 text-xs'}>{isVerified(record) ? t('verification.verifiedPill') : t('verification.notVerified')}</span></div>
                {record.verifiedOn && <p className="text-xs text-slate-500 mt-1">{formatLocalDateTime(record.verifiedOn)}</p>}
                {record.failureReason && <p className="text-xs text-destructive mt-2">{record.failureReason}</p>}
                {record.evidence && <div className="mt-3"><EvidenceThumb item={record.evidence} width={120} height={100} onClick={() => onPreview(record.evidence!)} /></div>}
                {record.evidenceExpired && <p className="text-xs text-slate-500 mt-2">{t('verification.recordingRemoved')}</p>}
                {record.device && <div className="text-xs text-slate-500 mt-2 space-y-1"><p>{record.device.deviceModel ?? record.device.platform} · {record.device.osVersion}</p><p>{t('verification.checkBiometric')}: {record.biometricVerified ? tc('yes') : tc('no')}</p>
                    {record.device.otherAccounts.map(account => <p key={account.userId}>{account.username} {account.cameFirst && `· ${t('verification.possiblyPlayedBy', { name: account.username })}`}</p>)}
                </div>}
                {record.flags.length > 0 && <div className="flex flex-wrap gap-2 mt-2">{record.flags.map(flag => <span key={flag} className="bg-warning/10 text-warning text-xs px-2 py-1 rounded-lg">{t(`verification.flag.${flag}`)}</span>)}</div>}
            </div>)}</div>
        </>}
        <Button className="mt-3" size="sm" variant="ghost" onClick={onRefresh}>{failed ? tc('retry') : tw('refresh')}</Button>
    </section>;
}
