import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, Info, LifeBuoy, Lock, LogOut, Mail, Share2, Trash2, User as UserIcon } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionLabel } from '../components/ui/SectionLabel';
import { MenuItem } from '../components/ui/MenuItem';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../lib/theme';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '1.0.0';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };
type Confirm = 'logout' | 'delete' | null;

/**
 * Web port of gamehubz-mobile/src/screens/SettingsScreen.tsx — a pure settings menu. Avatar and
 * username editing deliberately live only in Edit Profile Info, as on mobile.
 *
 * Deviations from mobile, all deliberate:
 *  - The two `Alert.alert` destructive confirms become ConfirmationModal, per the porting rules.
 *  - The version string reads VITE_APP_VERSION instead of expo-constants.
 */
export default function SettingsPage() {
    useDocumentTitle('Settings');
    const navigate = useNavigate();
    const { logout, deleteAccount } = useAuth();

    const [confirm, setConfirm] = useState<Confirm>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);

    const handleDeleteAccount = async () => {
        setIsDeleting(true);
        try {
            const success = await deleteAccount();
            setConfirm(null);
            setStatusModal(success
                ? { type: 'success', title: 'Account Deleted', message: 'Your account has been successfully deleted.' }
                : { type: 'error', title: 'Delete Failed', message: 'Failed to delete your account. Please try again later.' });
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="pb-8">
            <PageHeader title="Settings" showBack backTo="/profile" />

            {/* The menu is a reading column, not a full-bleed grid — it stops growing past a
                comfortable measure on wide screens. */}
            <div className="px-6 max-w-2xl">
                <div className="flex flex-col gap-5 pt-4">
                    <section>
                        <SectionLabel icon={<UserIcon size={13} />} title="Account" />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                            <MenuItem
                                icon={<UserIcon size={17} />}
                                label="Edit Profile Info"
                                onClick={() => navigate('/settings/profile')}
                            />
                            <MenuItem
                                icon={<Share2 size={17} />}
                                label="Manage Socials"
                                onClick={() => navigate('/settings/socials')}
                            />
                            <MenuItem
                                icon={<Lock size={17} />}
                                label="Password & Security"
                                onClick={() => navigate('/change-password')}
                                isLast
                            />
                        </div>
                    </section>

                    <section>
                        <SectionLabel icon={<LifeBuoy size={13} />} title="Support" color={COLORS.info} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                            <MenuItem icon={<HelpCircle size={17} />} label="Help Center" onClick={() => navigate('/help')} />
                            <MenuItem icon={<Mail size={17} />} label="Contact Us" onClick={() => navigate('/contact')} />
                            <MenuItem icon={<Info size={17} />} label="About Us" onClick={() => navigate('/about')} isLast />
                        </div>
                    </section>

                    <section>
                        <SectionLabel icon={<LogOut size={13} />} title="Account Actions" color={COLORS.destructive} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                            <MenuItem
                                icon={<LogOut size={17} />}
                                label="Log Out"
                                onClick={() => setConfirm('logout')}
                                destructive
                                showChevron={false}
                            />
                            <MenuItem
                                icon={<Trash2 size={17} />}
                                label="Delete Account"
                                onClick={() => setConfirm('delete')}
                                destructive
                                showChevron={false}
                                isLast
                            />
                        </div>
                    </section>
                </div>

                <div className="py-12 flex justify-center opacity-30">
                    <span className="text-white text-xs">GameHubz Web v{APP_VERSION}</span>
                </div>
            </div>

            <ConfirmationModal
                visible={confirm === 'logout'}
                onClose={() => setConfirm(null)}
                onConfirm={() => { setConfirm(null); logout(); }}
                title="Log Out"
                message="Are you sure you want to log out?"
                confirmText="Log Out"
                isDestructive
            />

            <ConfirmationModal
                visible={confirm === 'delete'}
                onClose={() => setConfirm(null)}
                onConfirm={handleDeleteAccount}
                title="Delete Account"
                message="Are you sure you want to delete your account? This action is permanent and cannot be undone."
                confirmText="Delete"
                isDestructive
                isLoading={isDeleting}
            />

            <StatusModal
                visible={!!statusModal}
                onClose={() => setStatusModal(null)}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </div>
    );
}
