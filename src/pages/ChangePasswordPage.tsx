import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Eye, EyeOff, Info, KeyRound, Lock } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { SectionLabel } from '../components/ui/SectionLabel';
import { StatusModal } from '../components/modals/StatusModal';
import { PageHeader } from '../components/layout/PageHeader';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Web port of gamehubz-mobile/src/screens/ChangePasswordScreen.tsx. */
export default function ChangePasswordPage() {
    useDocumentTitle('Change Password');
    const navigate = useNavigate();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
        onClose?: () => void;
    }>({ type: 'success', title: '', message: '' });

    const handleChangePassword = async (e: FormEvent) => {
        e.preventDefault();

        if (!currentPassword || !newPassword || !confirmPassword) {
            setStatusModalConfig({
                type: 'error',
                title: 'Missing Fields',
                message: 'Please fill in all password fields.',
            });
            setShowStatusModal(true);
            return;
        }

        if (newPassword !== confirmPassword) {
            setStatusModalConfig({
                type: 'error',
                title: 'Mismatch',
                message: 'New password and retype password do not match.',
            });
            setShowStatusModal(true);
            return;
        }

        if (newPassword.length < 6) {
            setStatusModalConfig({
                type: 'error',
                title: 'Weak Password',
                message: 'New password must be at least 6 characters long.',
            });
            setShowStatusModal(true);
            return;
        }

        setIsProcessing(true);
        try {
            const body = {
                newPassword: newPassword,
                oldPassword: currentPassword,
            };

            const response = await authenticatedFetch(ENDPOINTS.SET_PASSWORD, {
                method: 'POST',
                body: JSON.stringify(body),
            });

            if (response.ok) {
                setStatusModalConfig({
                    type: 'success',
                    title: 'Password Changed',
                    message: 'Your password has been updated successfully.',
                    onClose: () => navigate(-1),
                });
                setShowStatusModal(true);
            } else {
                const responseText = await response.text();

                let errorMsg = 'Please check your current password.';
                try {
                    const errorData = JSON.parse(responseText);
                    if (errorData.message) errorMsg = errorData.message;
                    else if (typeof errorData === 'string') errorMsg = errorData;
                } catch {
                    if (responseText) errorMsg = responseText;
                }

                setStatusModalConfig({
                    type: 'error',
                    title: 'Update Failed',
                    message: errorMsg,
                });
                setShowStatusModal(true);
            }
        } catch (error) {
            console.error('Password change error:', error);
            setStatusModalConfig({
                type: 'error',
                title: 'Network Error',
                message: 'Unable to connect to the server. Please try again later.',
            });
            setShowStatusModal(true);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="min-h-full flex flex-col">
            <PageHeader title="Change Password" showBack backTo="/profile" />

            <form onSubmit={handleChangePassword} noValidate className="flex-1 flex flex-col">
                <div className="flex-1 px-5 py-6">
                    <div className="w-full max-w-lg bg-white/[0.02] border border-white/[0.05] rounded-3xl p-5">
                        <SectionLabel icon={<Lock size={13} />} title="Security" />
                        <div className="flex flex-col gap-4">
                            <Input
                                label="CURRENT PASSWORD"
                                value={currentPassword}
                                onChange={e => setCurrentPassword(e.target.value)}
                                placeholder="Enter current password"
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="current-password"
                                leftIcon={<Lock size={20} />}
                                rightIcon={showPasswords ? <EyeOff size={20} /> : <Eye size={20} />}
                                rightIconLabel={showPasswords ? 'Hide passwords' : 'Show passwords'}
                                onRightIconClick={() => setShowPasswords(!showPasswords)}
                            />

                            <Input
                                label="NEW PASSWORD"
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                placeholder="Enter new password"
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="new-password"
                                leftIcon={<KeyRound size={20} />}
                            />

                            <Input
                                label="RETYPE NEW PASSWORD"
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                placeholder="Confirm new password"
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="new-password"
                                leftIcon={<CheckCircle2 size={20} />}
                            />

                            <div className="flex flex-row items-center gap-1.5 mt-1 text-slate-500">
                                <Info size={13} />
                                <span className="text-slate-500 text-xs">Password must be at least 6 characters long.</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-5 border-t border-white/5">
                    <Button
                        type="submit"
                        loading={isProcessing}
                        size="lg"
                        className="w-full max-w-lg h-14 rounded-2xl shadow-lg shadow-primary/30"
                    >
                        <span className="flex flex-row items-center justify-center gap-2">
                            <span className="text-primary-foreground font-black text-base">Update Password</span>
                            <ChevronRight size={16} />
                        </span>
                    </Button>
                </div>
            </form>

            <StatusModal
                visible={showStatusModal}
                onClose={() => {
                    setShowStatusModal(false);
                    if (statusModalConfig.onClose) statusModalConfig.onClose();
                }}
                type={statusModalConfig.type}
                title={statusModalConfig.title}
                message={statusModalConfig.message}
            />
        </div>
    );
}
