import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { TournamentFormModal } from '../tournament/form/TournamentFormModal';
import { TournamentFormSections } from '../tournament/form/TournamentFormSections';
import {
    CREATE_FORM_DEFAULTS,
    buildTournamentPayload,
    useTournamentForm,
    validateTournamentForm,
} from '../tournament/form/useTournamentForm';
import { useAuth } from '../../context/AuthContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../../lib/api';

interface CreateTournamentModalProps {
    visible: boolean;
    onClose: () => void;
    /** Opened from a hub — the hub picker is then fixed to it, as on mobile. */
    hubId?: string;
}

interface HubOption {
    id: string;
    name: string;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/CreateTournamentModal.tsx.
 *
 * The form itself lives in `components/tournament/form/` and is shared with EditTournamentModal —
 * the two mobile files are 64 KB and 63 KB of near-identical fields. This wrapper owns only what is
 * specific to creating: the hub list, `Status: 1`, and the triple-wrapped request body.
 *
 * Deviations from mobile, all deliberate:
 *  - The form resets every time the modal opens. Mobile keeps the typed values for the lifetime of
 *    the screen, which after a successful create leaves a filled form one tap from a duplicate.
 *  - `inviteFollowers` state exists on the mobile modal but no field ever renders or sends it, so
 *    it is dropped rather than ported as dead state.
 *  - The two DateTimePickerModals become `<input type="datetime-local">`.
 */
export function CreateTournamentModal({ visible, onClose, hubId }: CreateTournamentModalProps) {
    const { t } = useTranslation('tournament');
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const form = useTournamentForm('create', CREATE_FORM_DEFAULTS);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const hubsQuery = useQuery<HubOption[]>({
        queryKey: ['user-hubs-for-create', user?.id],
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_USER_HUBS(user!.id));
            if (!response.ok) throw new Error(i18n.t("web:copy.loadHubsFailed"));
            const data = await response.json();
            // Handle both direct array and wrapped { items: [] } pattern
            const list = Array.isArray(data) ? data : (data.items || []);
            return (list as Record<string, any>[])
                .filter(h => h.id || h.hubId) // ONLY hubs with a GUID
                .map(h => ({ id: h.id || h.hubId, name: h.name || h.hubName || t('form.unnamedHub') }));
        },
        enabled: visible && !!user?.id,
        staleTime: 60_000,
    });
    const hubs = hubsQuery.data ?? [];

    // Fresh form on every open (see the deviation note above).
    useEffect(() => {
        if (!visible) return;
        form.reset({ ...CREATE_FORM_DEFAULTS, hubId: hubId ?? '' });
        setError(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, hubId]);

    // Default to the hub we were opened from, else the first one the user owns — as on mobile.
    useEffect(() => {
        if (!visible || form.values.hubId) return;
        if (hubId) form.set('hubId', hubId);
        else if (hubs.length > 0) form.set('hubId', hubs[0].id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, hubId, hubs, form.values.hubId]);

    const handleSubmit = async () => {
        const validationError = validateTournamentForm('create', form.values, form.derived);
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsSubmitting(true);
        setError(null);
        try {
            const payload = buildTournamentPayload('create', form.values, form.derived, 1);
            // The endpoint has accepted the same object under three names since the first release;
            // sending only one of them is a behaviour change, so all three stay.
            const requestBody = { ...payload, inputDto: payload, modelSave: payload };

            const response = await authenticatedFetch(ENDPOINTS.CREATE_TOURNAMENT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(getErrorMessage(text) || t('validation.createFailed'));
            }

            // Mobile relies on its screens refetching on focus; here the lists are query-cached.
            queryClient.invalidateQueries({ queryKey: ['tournaments'] });
            queryClient.invalidateQueries({ queryKey: ['hub-tournaments'] });
            queryClient.invalidateQueries({ queryKey: ['hub', form.values.hubId] });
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
            eyebrow={t('form.newTournament')}
            title={t('form.createTournament')}
            submitLabel={t('form.createTournament')}
            isSubmitting={isSubmitting}
            error={error}
            onSubmit={handleSubmit}
        >
            <TournamentFormSections
                mode="create"
                form={form}
                hubs={hubs}
                isLoadingHubs={hubsQuery.isPending && visible}
                hubLocked={!!hubId}
            />
        </TournamentFormModal>
    );
}
