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
        return 'The code you entered is invalid. Double-check it or request a new one.';
    }
    if (msg.includes('expired') || msg.includes('invalidforgotpassword')) {
        return 'This code has expired. Please go back and request a new one.';
    }
    if (msg.includes('password') && msg.includes('match')) {
        return 'Passwords do not match. Please re-enter them.';
    }
    if (msg.includes('password')) {
        return 'Your new password does not meet the requirements.';
    }

    return 'We could not reset your password. The code might be invalid or expired — please try again.';
};

/** Web port of gamehubz-mobile/src/screens/ResetPasswordScreen.tsx. */
export default function ResetPasswordPage() {
    useDocumentTitle('Reset Password');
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
            newErrors.otpCode = 'Code is required';
        } else if (otpCode.length !== 6) {
            newErrors.otpCode = 'Code must be exactly 6 digits';
        }

        if (!password) {
            newErrors.password = 'Password is required';
        } else if (password.length < 6) {
            newErrors.password = 'Password must be at least 6 characters';
        } else if (!/(?=.*[a-z])/.test(password)) {
            newErrors.password = 'Password requires lowercase letter';
        } else if (!/(?=.*[A-Z])/.test(password)) {
            newErrors.password = 'Password requires uppercase letter';
        } else if (!/(?=.*\d)/.test(password)) {
            newErrors.password = 'Password requires number';
        }

        if (password !== confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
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
                    title: 'Password Reset',
                    message: 'Your password has been successfully reset. You can now log in with your new password.',
                    onClose: () => navigate('/login', { replace: true }),
                });
                setShowStatusModal(true);
            } else {
                const text = await response.text();
                const parsed = getErrorMessage(text);
                setStatusModalConfig({
                    type: 'error',
                    title: 'Reset Failed',
                    message: friendlyResetError(parsed),
                });
                setShowStatusModal(true);
            }
        } catch {
            setStatusModalConfig({
                type: 'error',
                title: 'Network Error',
                message: 'Failed to connect to the server. Please try again later.',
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

                <h1 className="text-3xl font-black text-white mb-2 text-center tracking-tight">New password</h1>
                <p className="text-slate-400 text-center px-6 text-[13px] leading-5 max-w-sm">
                    Enter the 6-digit code sent to <span className="text-white font-bold">{email}</span> and your new password.
                </p>
            </div>

            <form
                onSubmit={handleResetPassword}
                noValidate
                className="w-full max-w-sm flex flex-col gap-4 bg-white/[0.02] border border-white/[0.05] rounded-3xl p-5"
            >
                <Input
                    label="6-DIGIT CODE"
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
                    label="NEW PASSWORD"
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
                    rightIconLabel={showPassword ? 'Hide password' : 'Show password'}
                    onRightIconClick={() => setShowPassword(!showPassword)}
                    error={errors.password}
                />

                <Input
                    label="CONFIRM NEW PASSWORD"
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
                    rightIconLabel={showConfirmPassword ? 'Hide password' : 'Show password'}
                    onRightIconClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    error={errors.confirmPassword}
                />

                <Button type="submit" loading={isLoading} size="lg" className="mt-1 h-14 rounded-2xl shadow-lg shadow-primary/30">
                    <span className="flex flex-row items-center justify-center gap-2">
                        <span className="text-primary-foreground font-black text-base">Reset Password</span>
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
