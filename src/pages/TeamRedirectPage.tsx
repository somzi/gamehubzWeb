import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getTeamShareSummary } from '../lib/teamApi';

/**
 * Web port of gamehubz-mobile/src/screens/TeamRedirectScreen.tsx — the landing for a shared
 * /team/{id} link. A team only makes sense inside its tournament, so this resolves the tournament
 * from the teamId and replaces itself with the tournament page.
 *
 * Deviation from mobile: the focus params (`focusTeamId` / `focusTeamName` /
 * `focusTeamRequiresApproval`) are passed as router state rather than appended to the URL —
 * deep-link query params are explicitly out of scope for this port, and the tournament page does
 * not read them yet. The redirect itself is what the shared link needs.
 */
export default function TeamRedirectPage() {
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
                navigate(`/tournament/${team.tournamentId}`, {
                    replace: true,
                    state: {
                        focusTeamId: team.teamId,
                        focusTeamName: team.teamName,
                        focusTeamRequiresApproval: team.requiresApproval,
                    },
                });
            } catch {
                setFailed(true);
            }
        })();
    }, [teamId, navigate]);

    if (failed) {
        return (
            <div className="flex flex-col items-center justify-center py-24 px-6">
                <p className="text-white font-black text-lg text-center">Team not found</p>
                <p className="text-slate-500 mt-2 text-center text-sm">
                    This link may have expired, or the team was removed.
                </p>
            </div>
        );
    }

    return (
        <div className="flex items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-primary" />
        </div>
    );
}
