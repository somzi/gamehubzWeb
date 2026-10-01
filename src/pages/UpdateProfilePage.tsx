import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { Camera, Globe, IdCard, Loader2, User as UserIcon } from 'lucide-react';
import { SettingsWorkspace } from '../components/settings/SettingsWorkspace';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { CountryPicker } from '../components/ui/CountryPicker';
import { StatusModal } from '../components/modals/StatusModal';
import { useAuth } from '../context/AuthContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { MAX_FILE_SIZE, formatFileSize, isFileSizeValid } from '../lib/image';
import { getRegionName } from '../lib/countries';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type StatusConfig = {
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
    /** Runs when the modal is dismissed — used to leave the page after a successful save. */
    onDismiss?: () => void;
};

/**
 * Web port of gamehubz-mobile/src/screens/UpdateProfileScreen.tsx.
 *
 * Deviations from mobile, all deliberate:
 *  - `expo-image-picker` becomes a hidden `<input type="file">`; the mobile permission prompt has
 *    no web counterpart (the file dialog *is* the consent), the size check is unchanged.
 *  - The sticky footer button becomes a normal one at the end of the form — there is no keyboard
 *    covering the page to dodge.
 */
export function ProfileSettingsForm() {
    useTranslation();
    const { user, updateProfile, refreshUser, isLoading } = useAuth();

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [username, setUsername] = useState(user?.username || '');
    const [nickName, setNickName] = useState(user?.nickName || '');
    // Country: editable only while unset; once set it locks.
    const [country, setCountry] = useState<string | null>(user?.country ?? null);
    const countryLocked = !!user?.country;

    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);

    useEffect(() => {
        refreshUser();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Re-seed the fields whenever the profile arrives or changes underneath, as on mobile.
    useEffect(() => {
        if (user) {
            setUsername(user.username);
            setNickName(user.nickName || '');
            setCountry(user.country ?? null);
        }
    }, [user]);

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Reset immediately so picking the same file twice still fires a change event.
        event.target.value = '';
        if (!file) return;

        if (!isFileSizeValid(file)) {
            setStatusModal({
                type: 'error',
                title: i18n.t("profile:edit.fileTooLarge"),
                message: i18n.t("profile:edit.fileTooLargeMessage", { max: formatFileSize(MAX_FILE_SIZE), actual: formatFileSize(file.size) }),
            });
            return;
        }

        setIsUploadingAvatar(true);
        try {
            const formData = new FormData();
            formData.append('avatar', file, file.name);

            const response = await authenticatedFetch(ENDPOINTS.UPLOAD_AVATAR, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                throw new Error(await response.text());
            }

            setStatusModal({
                type: 'success',
                title: i18n.t("profile:edit.avatarUpdated"),
                message: i18n.t("profile:edit.avatarUpdatedMessage"),
            });
            await refreshUser();
        } catch (error) {
            setStatusModal({
                type: 'error',
                title: i18n.t("profile:edit.uploadFailed"),
                message: getErrorMessage(error) || i18n.t("profile:edit.uploadFailedMessage"),
            });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleSave = async () => {
        if (isLoading || isUploadingAvatar) return;
        if (!username.trim()) {
            setStatusModal({ type: 'error', title: i18n.t("profile:edit.emptyUsername"), message: i18n.t("profile:edit.emptyUsernameMessage") });
            return;
        }

        const success = await updateProfile({
            id: user?.id,
            username: username.trim(),
            nickName: nickName.trim(),
            // Only send when newly set (locked once it exists) so the backend applies it just once.
            country: !countryLocked && country ? country : undefined,
        });

        setStatusModal(success
            ? {
                type: 'success',
                title: i18n.t("profile:edit.profileUpdated"),
                message: i18n.t("profile:edit.profileUpdatedMessage"),
            }
            : { type: 'error', title: i18n.t("profile:edit.updateFailed"), message: i18n.t("profile:edit.updateFailedMessage") });
    };

    const form = (
        <>
            <header className="mb-8"><h2 className="text-2xl font-medium tracking-tight text-white">{i18n.t("profile:edit.sectionBasicInfo")}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{i18n.t("web:redesign.profileSettingsHint")}</p></header>
            <form className="max-w-3xl" onSubmit={event => { event.preventDefault(); void handleSave(); }}>
                <div className="mb-8 flex items-center gap-5 border-b border-white/10 pb-8">
                    <PlayerAvatar name={user?.username || i18n.t("profile:edit.userFallback")} src={user?.avatarUrl} size="xl" className="h-20 w-20 border border-white/15" />
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploadingAvatar} className="desktop-secondary-button">{isUploadingAvatar ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}{i18n.t("profile:edit.changePhoto")}</button>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                    <Input label={i18n.t("profile:edit.usernameLabel")} value={username} onChange={e => setUsername(e.target.value)} placeholder={i18n.t("profile:edit.usernamePlaceholder")} leftIcon={<UserIcon size={16} />} />
                    <Input label={i18n.t("profile:edit.nicknameLabel")} value={nickName} onChange={e => setNickName(e.target.value)} placeholder={i18n.t("profile:edit.nicknamePlaceholder")} leftIcon={<IdCard size={16} />} />
                    <div>
                        <CountryPicker label={i18n.t("profile:edit.countryLabel")} value={country} onSelect={setCountry} locked={countryLocked} />
                        {!countryLocked && country && <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Globe size={13} />{i18n.t("web:copy.region")} {getRegionName(user?.region)} {i18n.t("web:copy.countryRegionHint")}</p>}
                    </div>
                </div>
                <div className="mt-9 flex justify-end border-t border-white/10 pt-6"><Button type="submit" loading={isLoading} disabled={isUploadingAvatar}>{i18n.t("profile:edit.saveChanges")}</Button></div>
            </form>
            <StatusModal
                visible={!!statusModal}
                onClose={() => {
                    const dismissed = statusModal;
                    setStatusModal(null);
                    dismissed?.onDismiss?.();
                }}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </>
    );
    return form;
}

export default function UpdateProfilePage() {
    useTranslation();
    useDocumentTitle(i18n.t("profile:socialModal.title"));
    return <SettingsWorkspace><ProfileSettingsForm /></SettingsWorkspace>;
}
