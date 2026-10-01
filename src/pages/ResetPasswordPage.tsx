import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Eye, EyeOff, KeyRound, LockKeyhole } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StatusModal } from '../components/modals/StatusModal';
import { AuthLayout } from '../components/layout/AuthLayout';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const friendlyResetError = (raw: string): string => {
    const msg = raw.toLowerCase();

    if (msg.includes('forgot password token') || msg.includes('not found')) {
        return i18n.t('auth:reset.codeInvalid');
    }
    if (msg.includes('expired') || msg.includes('invalidforgotpassword')) {
        return i18n.t('auth:reset.codeExpired');
    }
    if (msg.includes('password') && msg.includes('match')) {
        return i18n.t('auth:reset.passwordsMismatchRetry');
    }
    if (msg.includes('password')) {
        return i18n.t('auth:reset.passwordRequirements');
    }

    return i18n.t('auth:reset.genericFailure');
};

/** Web port of gamehubz-mobile/src/screens/ResetPasswordScreen.tsx. */
export default function ResetPasswordPage() {
    useTranslation('auth');
    useDocumentTitle(i18n.t('auth:reset.resetPassword'));
    const navigate = useNavigate();
    const location = useLocation();
    // Mobile gets the email as a route param. On the web it rides in router state rather
    // than the URL, so it never lands in history, logs or a shared link.
    const email = (location.state as { email?: string } | null)?.email;

    const [otpCode, setOtpCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const [errors, setErrors] = useState<{
        otpCode?: string;
        password?: string;
        confirmPassword?: string;
    }>({});

    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
        onClose?: () => void;
    }>({ type: 'error', title: 'Error', message: '' });

    // Landing here directly (refresh, bookmark) means we have no email to reset against.
    if (!email) return <Navigate to="/forgot-password" replace />;

    const validate = () => {
        const newErrors: typeof errors = {};

        if (!otpCode) {
            newErrors.otpCode = i18n.t('auth:reset.codeRequired');
        } else if (otpCode.length !== 6) {
            newErrors.otpCode = i18n.t('auth:reset.codeSixDigits');
        }

        if (!password) {
            newErrors.password = i18n.t('auth:reset.passwordRequired');
        } else if (password.length < 6) {
            newErrors.password = i18n.t('auth:reset.passwordMinLength');
        } else if (!/(?=.*[a-z])/.test(password)) {
            newErrors.password = i18n.t('auth:reset.passwordNeedsLowercase');
        } else if (!/(?=.*[A-Z])/.test(password)) {
            newErrors.password = i18n.t('auth:reset.passwordNeedsUppercase');
        } else if (!/(?=.*\d)/.test(password)) {
            newErrors.password = i18n.t('auth:reset.passwordNeedsNumber');
        }

        if (password !== confirmPassword) {
            newErrors.confirmPassword = i18n.t('auth:reset.passwordsDoNotMatch');
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleResetPassword = async (e: FormEvent) => {
        e.preventDefault();
        if (!validate()) return;

        setIsLoading(true);

        try {
            const payload = {
                Email: email,
                OtpCode: otpCode,
                Password: password,
                ConfirmPassword: confirmPassword,
            };

            const response = await authenticatedFetch(ENDPOINTS.RESET_PASSWORD, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                setStatusModalConfig({
                    type: 'success',
                    title: i18n.t('auth:reset.successTitle'),
                    message: i18n.t('auth:reset.successMessage'),
                    onClose: () => navigate('/login', { replace: true }),
                });
                setShowStatusModal(true);
            } else {
                const text = await response.text();
                const parsed = getErrorMessage(text);
                setStatusModalConfig({
                    type: 'error',
                    title: i18n.t('auth:reset.failedTitle'),
                    message: friendlyResetError(parsed),
                });
                setShowStatusModal(true);
            }
        } catch {
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:networkError'),
                message: i18n.t('auth:networkErrorMessage'),
            });
            setShowStatusModal(true);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AuthLayout showBack backTo="/forgot-password">
            <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-5 text-primary">
                    <KeyRound size={30} />
                </div>

                <h1 className="text-3xl font-semibold text-white mb-2 text-center tracking-tight">{i18n.t('auth:reset.title')} </h1>
                <p className="text-slate-400 text-center px-6 text-[13px] leading-5 max-w-xl">
                    {i18n.t("web:copy.resetIntro")}{' '}<span className="text-white font-bold">{email}</span> {' '}{i18n.t("web:copy.resetTail")}{' '}</p>
            </div>

            <form
                onSubmit={handleResetPassword}
                noValidate
                className="w-full max-w-xl flex flex-col gap-4 bg-white/[0.02] border border-white/[0.05] rounded-2xl p-5"
            >
                <Input
                    label={i18n.t('auth:reset.codeLabel')}
                    placeholder="000000"
                    value={otpCode}
                    onChange={e => {
                        setOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6));
                        setErrors(prev => ({ ...prev, otpCode: undefined }));
                    }}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    leftIcon={<LockKeyhole size={20} />}
                    error={errors.otpCode}
                />

                <Input
                    label={i18n.t('auth:reset.title')}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => {
                        setPassword(e.target.value);
                        setErrors(prev => ({ ...prev, password: undefined }));
                    }}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    leftIcon={<LockKeyhole size={20} />}
                    rightIcon={showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    rightIconLabel={showPassword ? i18n.t("web:copy.hidePassword") : i18n.t("web:copy.showPassword")}
                    onRightIconClick={() => setShowPassword(!showPassword)}
                    error={errors.password}
                />

                <Input
                    label={i18n.t('auth:reset.confirmNewPasswordLabel')}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={e => {
                        setConfirmPassword(e.target.value);
                        setErrors(prev => ({ ...prev, confirmPassword: undefined }));
                    }}
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    leftIcon={<CheckCircle2 size={20} />}
                    rightIcon={showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    rightIconLabel={showConfirmPassword ? i18n.t("web:copy.hidePassword") : i18n.t("web:copy.showPassword")}
                    onRightIconClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    error={errors.confirmPassword}
                />

                <Button type="submit" loading={isLoading} size="lg" className="mt-1 h-14 rounded-2xl shadow-lg shadow-primary/30">
                    <span className="flex flex-row items-center justify-center gap-2">
                        <span className="text-primary-foreground font-semibold text-base">{i18n.t('auth:reset.resetPassword')} </span>
                        <ChevronRight size={16} />
                    </span>
                </Button>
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
        </AuthLayout>
    );
}
