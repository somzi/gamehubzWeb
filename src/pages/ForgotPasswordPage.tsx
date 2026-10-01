import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Mail, MailOpen } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StatusModal } from '../components/modals/StatusModal';
import { AuthLayout } from '../components/layout/AuthLayout';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const friendlyForgotError = (raw: string): string => {
    const msg = raw.toLowerCase();

    if (msg.includes('userentity') || msg.includes('not found') || msg.includes('does not exist')) {
        return i18n.t('auth:forgot.accountNotFound');
    }
    if (msg.includes('email') && msg.includes('empty')) {
        return i18n.t('auth:forgot.emailEmpty');
    }

    return i18n.t('auth:forgot.sendFailed');
};

/** Web port of gamehubz-mobile/src/screens/ForgotPasswordScreen.tsx. */
export default function ForgotPasswordPage() {
    useTranslation('auth');
    useDocumentTitle(i18n.t("auth:forgot.title"));
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
    }>({ type: 'error', title: 'Error', message: '' });

    const handleSendCode = async (e: FormEvent) => {
        e.preventDefault();

        if (!email.trim()) {
            setError(i18n.t('auth:forgot.enterEmail'));
            return;
        }

        // Basic email regex
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError(i18n.t('auth:forgot.enterValidEmail'));
            return;
        }

        setError(undefined);
        setIsLoading(true);

        // Backend stores email lowercased — canonicalize here so the OTP lookup matches.
        const normalizedEmail = email.trim().toLowerCase();

        try {
            const response = await authenticatedFetch(ENDPOINTS.FORGOT_PASSWORD_V2, {
                method: 'POST',
                body: JSON.stringify(normalizedEmail), // [FromBody] string — the email
            });

            if (response.ok) {
                // The email travels in router state, never in the URL.
                navigate('/reset-password', { state: { email: normalizedEmail } });
            } else {
                const text = await response.text();
                const parsed = getErrorMessage(text);
                setStatusModalConfig({
                    type: 'error',
                    title: i18n.t('auth:forgot.requestFailed'),
                    message: friendlyForgotError(parsed),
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
        <AuthLayout showBack backTo="/login">
            <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-5 text-primary">
                    <MailOpen size={30} />
                </div>

                <h1 className="text-3xl font-semibold text-white mb-2 text-center tracking-tight">{i18n.t('auth:forgot.title')} </h1>
                <p className="text-slate-400 text-center px-6 text-[13px] leading-5 max-w-xl">
                    {i18n.t('auth:forgot.subtitle')} </p>
            </div>

            <form
                onSubmit={handleSendCode}
                noValidate
                className="w-full max-w-xl flex flex-col gap-4 bg-white/[0.02] border border-white/[0.05] rounded-2xl p-5"
            >
                <Input
                    label={i18n.t('auth:emailAddress')}
                    placeholder={i18n.t('auth:forgot.emailPlaceholder')}
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(undefined); }}
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    leftIcon={<Mail size={20} />}
                    error={error}
                />

                <Button type="submit" loading={isLoading} size="lg" className="mt-1 h-14 rounded-2xl shadow-lg shadow-primary/30">
                    <span className="flex flex-row items-center justify-center gap-2">
                        <span className="text-primary-foreground font-semibold text-base">{i18n.t('auth:forgot.sendResetCode')} </span>
                        <ChevronRight size={16} />
                    </span>
                </Button>
            </form>

            <StatusModal
                visible={showStatusModal}
                onClose={() => setShowStatusModal(false)}
                type={statusModalConfig.type}
                title={statusModalConfig.title}
                message={statusModalConfig.message}
            />
        </AuthLayout>
    );
}
