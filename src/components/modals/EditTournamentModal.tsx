import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TournamentFormModal } from '../tournament/form/TournamentFormModal';
import { TournamentFormSections } from '../tournament/form/TournamentFormSections';
import {
    buildTournamentPayload,
    tournamentToFormValues,
    useTournamentForm,
    validateTournamentForm,
} from '../tournament/form/useTournamentForm';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../../lib/api';

interface EditTournamentModalProps {
    visible: boolean;
    onClose: () => void;
    tournament: Record<string, any> | null;
    onSaveSuccess: () => void;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/EditTournamentModal.tsx. Shares every field
 * with CreateTournamentModal through `components/tournament/form/`; this wrapper owns the prefill,
 * the status-based locks and the update call.
 *
 * Deviations from mobile, all deliberate:
 *  - Errors are read with `getErrorMessage(await response.text())`. Mobile reads `response.json()`
 *    for a `.message`, which on this transport is never populated — every failure showed the
 *    generic fallback.
 *  - Mobile declares a `formatToISO` helper here and never calls it; the payload's own
 *    `new Date(...).toISOString()` is what ships, so only that behaviour is ported.
 *  - The bottom sheet becomes the same centred dialog the create form uses.
 */
export function EditTournamentModal({ visible, onClose, tournament, onSaveSuccess }: EditTournamentModalProps) {
    const { t } = useTranslation('tournament');
    const form = useTournamentForm('edit', tournamentToFormValues(tournament));
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const tStatus = Number(tournament?.status !== undefined ? tournament.status : tournament?.Status);
    // Editable while Open (0), Upcoming (1) or Reg. Closed (2); locked once play starts.
    const canEditAll = tStatus === 0 || tStatus === 1 || tStatus === 2;
    // The deadline cannot be changed once registration is closed (status 2).
    const canEditDeadline = tStatus === 0 || tStatus === 1;
    // A tournament in Draft with a stored opening time is one waiting to open — the only state in
    // which the schedule can still be moved. Once registration is live the field is history.
    const isScheduled = tStatus === 0 && !!(tournament?.registrationOpensAt || tournament?.RegistrationOpensAt);

    // Re-sync whenever the modal opens or the tournament prop changes — the form state is
    // initialised once, so without this it keeps showing stale values after a parent refetch.
    useEffect(() => {
        if (!visible || !tournament) return;
        form.reset(tournamentToFormValues(tournament));
        setError(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, tournament]);

    const handleSave = async () => {
        const validationError = validateTournamentForm('edit', form.values, form.derived, canEditAll, isScheduled);
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsSubmitting(true);
        setError(null);
        try {
            const payload = {
                ...buildTournamentPayload('edit', form.values, form.derived, tStatus),
                Id: tournament?.id ?? tournament?.Id,
                // Structural fields are only honoured by the backend when this is true AND the
                // tournament hasn't started; otherwise it preserves the persisted values.
                AllowStructuralEdits: true,
            };

            const response = await authenticatedFetch(ENDPOINTS.CREATE_TOURNAMENT, {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(getErrorMessage(text) || t('validation.updateFailed'));
            }

            onSaveSuccess();
            onClose();
        } catch (err) {
            setError(getErrorMessage(err) || t('common:unexpectedError'));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <TournamentFormModal
            visible={visible}
            onClose={onClose}
            eyebrow={t('form.manageTournament')}
            title={t('form.editTournament')}
            submitLabel={t('form.saveChanges')}
            isSubmitting={isSubmitting}
            error={error}
            onSubmit={handleSave}
        >
            <TournamentFormSections
                mode="edit"
                form={form}
                canEditAll={canEditAll}
                canEditDeadline={canEditDeadline}
                isScheduled={isScheduled}
            />
        </TournamentFormModal>
    );
}
