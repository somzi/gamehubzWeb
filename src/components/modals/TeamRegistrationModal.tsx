import i18n from '../../i18n';
import { isRejectedTournamentJoinCode } from '../../lib/tournamentJoinCode';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Flag, Lock, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/Toggle';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { createTeam } from '../../lib/teamApi';
import { getErrorMessage } from '../../lib/api';
import type { TeamDto } from '../../types/team';

interface TeamRegistrationModalProps {
    joinCode?: string | null;
    onCodeAccepted?: (code: string) => void;
    onCodeRejected?: () => void;
    isPrivate?: boolean;
    visible: boolean;
    onClose: () => void;
    tournamentId: string;
    onTeamJoined: (team: TeamDto) => void;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/TeamRegistrationModal.tsx.
 *
 * Same as mobile: this sheet only *creates* a team. Joining an existing one happens from the
 * Teams tab's Open list, which is why the modal has no team picker despite its title.
 */
export function TeamRegistrationModal({ visible, onClose, tournamentId, onTeamJoined, joinCode, isPrivate, onCodeAccepted, onCodeRejected }: TeamRegistrationModalProps) {
    const { t } = useTranslation('tournament');
    const [code, setCode] = useState(joinCode ?? '');
    const [teamName, setTeamName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [requiresApproval, setRequiresApproval] = useState(false);

    useEffect(() => {
        if (visible) {
            setCode(joinCode ?? '');
            setTeamName('');
            setCreateError(null);
            setRequiresApproval(false);
        }
    }, [visible, joinCode]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isCreating) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, isCreating, onClose]);

    const handleCreateTeam = async (e: FormEvent) => {
        e.preventDefault();
        if (!teamName.trim()) {
            setCreateError(i18n.t("team:teamNameRequired"));
            return;
        }
        setIsCreating(true);
        setCreateError(null);
        try {
            const team = await createTeam(tournamentId, teamName.trim(), requiresApproval, code || undefined);
            if (code) onCodeAccepted?.(code);
            onTeamJoined(team);
            onClose();
        } catch (err: unknown) {
            if (isRejectedTournamentJoinCode(err)) { setCode(''); onCodeRejected?.(); }
            setCreateError(getErrorMessage(err));
        } finally {
            setIsCreating(false);
        }
    };

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-pine/40 backdrop-blur-[3px] px-5 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={TEAM_LABELS.REGISTRATION_MODAL_TITLE}
        >
            <button
                type="button"
                aria-label={i18n.t("common:close")}
                className="absolute inset-0 cursor-default"
                onClick={isCreating ? undefined : onClose}
            />

            <form
                onSubmit={handleCreateTeam}
                className="relative bg-background rounded-xl border border-ink/10 shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto animate-scale-in"
            >
                <div className="flex flex-row justify-between items-center p-6 border-b border-ink/5">
                    <h2 className="text-xl font-bold text-ink">{TEAM_LABELS.REGISTRATION_MODAL_TITLE}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="bg-ink/5 p-2 rounded-full text-ink-3 hover:text-foreground transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="px-6 py-6 flex flex-col gap-5">
                    {isPrivate && <label className="text-sm text-ink-2">{t('joinCode.teamCodeLabel')}<input required pattern="[0-9]{6}" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full mt-2 bg-ink/5 border border-ink/10 rounded-xl p-3 text-ink" /><span className="block text-xs text-ink-4 mt-2">{t('joinCode.teamCodeHint')}</span></label>}
                    <div>
                        <label htmlFor="team-name" className="flex flex-row items-center mb-3 text-sm font-bold text-ink">
                            <Flag size={16} className="mr-1.5" style={{ color: 'rgb(var(--team))' }} />
                            {TEAM_LABELS.TEAM_NAME_LABEL}
                        </label>
                        <input
                            id="team-name"
                            className="w-full bg-card p-4 rounded-xl text-ink border border-ink/10 text-sm outline-none placeholder:text-ink-4 focus:border-primary/40 transition-colors"
                            placeholder={TEAM_LABELS.TEAM_NAME_PLACEHOLDER}
                            value={teamName}
                            onChange={e => setTeamName(e.target.value)}
                            autoFocus
                        />
                    </div>

                    <div className="flex flex-row items-center justify-between bg-card p-4 rounded-xl border border-ink/5 gap-4">
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                            <div className="flex flex-row items-center gap-2">
                                <Lock size={16} className="text-info shrink-0" />
                                <span className="text-sm font-bold text-ink">{i18n.t("team:privateTeam")}</span>
                            </div>
                            <span className="text-xs text-ink-3">{i18n.t("team:privateTeamHint")}</span>
                        </div>
                        <Toggle
                            value={requiresApproval}
                            onValueChange={setRequiresApproval}
                            activeColor="rgb(var(--team))"
                            inactiveColor="rgb(var(--ink-5))"
                            label={i18n.t("team:privateTeam")}
                        />
                    </div>

                    {createError && <p className="text-destructive text-xs text-center">{createError}</p>}

                    <Button
                        type="submit"
                        loading={isCreating}
                        disabled={isCreating || !teamName.trim()}
                        className="w-full py-4 rounded-xl"
                        style={{ backgroundColor: 'rgb(var(--team))', color: '#06251D' }}
                    >
                        <span className="font-semibold">{TEAM_LABELS.CREATE_TEAM_BUTTON}</span>
                    </Button>
                </div>
            </form>
        </div>
    );
}
