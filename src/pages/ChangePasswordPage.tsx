import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Eye, EyeOff, Info, KeyRound, Lock } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StatusModal } from '../components/modals/StatusModal';
import { SettingsWorkspace } from '../components/settings/SettingsWorkspace';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Web port of gamehubz-mobile/src/screens/ChangePasswordScreen.tsx. */
export default function ChangePasswordPage() {
    useTranslation('auth');
    useDocumentTitle(i18n.t('auth:change.title'));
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
                title: i18n.t('auth:change.missingFields'),
                message: i18n.t('auth:change.missingFieldsMessage'),
            });
            setShowStatusModal(true);
            return;
        }

        if (newPassword !== confirmPassword) {
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:change.mismatch'),
                message: i18n.t('auth:change.mismatchMessage'),
            });
            setShowStatusModal(true);
            return;
        }

        if (newPassword.length < 6) {
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:change.weakPassword'),
                message: i18n.t('auth:change.weakPasswordMessage'),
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
                    title: i18n.t('auth:change.changedTitle'),
                    message: i18n.t('auth:change.changedMessage'),
                    onClose: () => navigate(-1),
                });
                setShowStatusModal(true);
            } else {
                const responseText = await response.text();

                let errorMsg = i18n.t('auth:change.checkCurrentPassword');
                try {
                    const errorData = JSON.parse(responseText);
                    if (errorData.message) errorMsg = errorData.message;
                    else if (typeof errorData === 'string') errorMsg = errorData;
                } catch {
                    if (responseText) errorMsg = responseText;
                }

                setStatusModalConfig({
                    type: 'error',
                    title: i18n.t('auth:change.updateFailed'),
                    message: errorMsg,
                });
                setShowStatusModal(true);
            }
        } catch (error) {
            console.error('Password change error:', error);
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:networkError'),
                message: i18n.t('auth:change.networkErrorMessage'),
            });
            setShowStatusModal(true);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <SettingsWorkspace>

            <h2 className="mb-8 text-2xl font-medium tracking-tight text-white">{i18n.t("settings:passwordSecurity")}</h2>
            <form onSubmit={handleChangePassword} noValidate className="max-w-2xl">
                <div className="pb-8">
                    <div className="max-w-xl">
                        <div className="flex flex-col gap-4">
                            <Input
                                label={i18n.t('auth:change.currentPasswordLabel')}
                                value={currentPassword}
                                onChange={e => setCurrentPassword(e.target.value)}
                                placeholder={i18n.t('auth:change.currentPasswordPlaceholder')}
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="current-password"
                                leftIcon={<Lock size={20} />}
                                rightIcon={showPasswords ? <EyeOff size={20} /> : <Eye size={20} />}
                                rightIconLabel={showPasswords ? i18n.t("web:copy.hidePasswords") : i18n.t("web:copy.showPasswords")}
                                onRightIconClick={() => setShowPasswords(!showPasswords)}
                            />

                            <Input
                                label={i18n.t('auth:change.newPasswordLabel')}
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                placeholder={i18n.t('auth:change.newPasswordPlaceholder')}
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="new-password"
                                leftIcon={<KeyRound size={20} />}
                            />

                            <Input
                                label={i18n.t('auth:change.retypePasswordLabel')}
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                placeholder={i18n.t('auth:change.retypePasswordPlaceholder')}
                                type={showPasswords ? 'text' : 'password'}
                                autoComplete="new-password"
                                leftIcon={<CheckCircle2 size={20} />}
                            />

                            <div className="flex flex-row items-center gap-1.5 mt-1 text-slate-500">
                                <Info size={13} />
                                <span className="text-slate-500 text-xs">{i18n.t('auth:change.minLengthHint')} </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-white/10 pt-6">
                    <Button
                        type="submit"
                        loading={isProcessing}
                        size="lg"
                        className="h-11 rounded-lg"
                    >
                        <span className="flex flex-row items-center justify-center gap-2">
                            <span className="text-primary-foreground font-semibold text-base">{i18n.t('auth:change.updatePassword')} </span>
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
        </SettingsWorkspace>
    );
}
