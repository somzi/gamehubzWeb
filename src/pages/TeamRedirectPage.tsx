import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getTeamShareSummary } from '../lib/teamApi';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/**
 * Web port of gamehubz-mobile/src/screens/TeamRedirectScreen.tsx — the landing for a shared
 * /team/{id} link. A team only makes sense inside its tournament, so this resolves the tournament
 * from the teamId and replaces itself with the tournament page.
 *
 * Deviation from mobile: only the team *id* is handed on, as `?team=`. Mobile also passes the name
 * and the approval flag so its join prompt can render before any fetch; the tournament page reads
 * the team out of its own open-teams list instead, and a name in the URL would be one more thing
 * that goes stale the moment the captain renames the squad.
 */
export default function TeamRedirectPage() {
    useTranslation();
    useDocumentTitle(i18n.t("team:modeTeam"));
    const { teamId = '' } = useParams();
    const navigate = useNavigate();
    const handled = useRef(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (handled.current) return;
        handled.current = true;

        (async () => {
            try {
                const team = await getTeamShareSummary(teamId);
                navigate(`/tournament/${team.tournamentId}?team=${encodeURIComponent(team.teamId)}`, {
                    replace: true,
                });
            } catch {
                setFailed(true);
            }
        })();
    }, [teamId, navigate]);

    if (failed) {
        return (
            <div className="flex flex-col items-center justify-center py-24 px-6">
                <p className="text-white font-semibold text-lg text-center">{i18n.t("team:dashboard.teamNotFound")}</p>
                <p className="text-slate-500 mt-2 text-center text-sm">
                    {i18n.t("web:copy.expiredTeamLink")}{' '}</p>
            </div>
        );
    }

    return (
        <div className="flex items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-primary" />
        </div>
    );
}
