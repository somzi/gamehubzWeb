import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ChevronRight, Globe, IdCard, Loader2, User as UserIcon } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { CountryPicker } from '../components/ui/CountryPicker';
import { SectionLabel } from '../components/ui/SectionLabel';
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
export default function UpdateProfilePage() {
    useDocumentTitle('Edit Profile');
    const navigate = useNavigate();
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
                title: 'File Too Large',
                message: `Maximum allowed image size is ${formatFileSize(MAX_FILE_SIZE)}. Your image is ${formatFileSize(file.size)}.`,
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
                title: 'Avatar Updated',
                message: 'Your profile picture has been updated successfully.',
            });
            await refreshUser();
        } catch (error) {
            setStatusModal({
                type: 'error',
                title: 'Upload Failed',
                message: getErrorMessage(error) || 'Failed to update profile picture',
            });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleSave = async () => {
        if (!username.trim()) {
            setStatusModal({ type: 'error', title: 'Empty Username', message: 'Username cannot be empty' });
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
                title: 'Profile Updated',
                message: 'Profile updated successfully',
                onDismiss: () => navigate(-1),
            }
            : { type: 'error', title: 'Update Failed', message: 'Failed to update profile' });
    };

    return (
        <div className="pb-8">
            <PageHeader title="Edit Profile Info" showBack backTo="/settings" />

            <div className="px-5 py-6 max-w-2xl">
                {/* Avatar */}
                <div className="flex flex-col items-center mb-8">
                    <div className="relative">
                        <PlayerAvatar
                            name={user?.username || 'User'}
                            src={user?.avatarUrl}
                            size="xl"
                            className="w-24 h-24 border-4 border-primary/20"
                        />
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploadingAvatar}
                            aria-label="Change profile photo"
                            className="absolute bottom-0 right-0 bg-primary w-8 h-8 rounded-full flex items-center justify-center border-2 border-background text-white disabled:opacity-60"
                        >
                            {isUploadingAvatar ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarChange}
                            className="hidden"
                        />
                    </div>
                    <p className="text-sm font-medium text-muted-foreground mt-3">Change Profile Photo</p>
                </div>

                <div className="mb-8 bg-white/[0.02] border border-white/[0.05] rounded-3xl p-5">
                    <SectionLabel icon={<UserIcon size={13} />} title="Basic Info" />
                    <div className="flex flex-col gap-4">
                        <Input
                            label="USERNAME"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder="Enter username"
                            leftIcon={<UserIcon size={18} />}
                        />
                        <Input
                            label="NICKNAME"
                            value={nickName}
                            onChange={e => setNickName(e.target.value)}
                            placeholder="In-game nick"
                            leftIcon={<IdCard size={18} />}
                        />
                        <div>
                            <CountryPicker
                                label="COUNTRY"
                                value={country}
                                onSelect={setCountry}
                                locked={countryLocked}
                            />
                            {!countryLocked && country && (
                                <div className="flex flex-row items-center mt-2 ml-1 text-slate-500">
                                    <Globe size={13} />
                                    <span className="text-xs font-medium ml-1.5">
                                        Region: {getRegionName(user?.region)} → updates to match your country
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <Button
                    onClick={handleSave}
                    loading={isLoading}
                    size="lg"
                    className="w-full h-14 rounded-2xl gap-2"
                >
                    <span className="text-primary-foreground font-black text-base">Save Changes</span>
                    <ChevronRight size={16} className="text-primary-foreground" />
                </Button>
            </div>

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
        </div>
    );
}
