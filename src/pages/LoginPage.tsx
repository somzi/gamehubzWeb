import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StatusModal } from '../components/modals/StatusModal';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Web port of gamehubz-mobile/src/screens/LoginScreen.tsx. */
export default function LoginPage() {
    useTranslation('auth');
    useDocumentTitle(i18n.t('auth:login.logIn'));
    const navigate = useNavigate();
    const location = useLocation();
    const { login, isLoading } = useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
    }>({ type: 'error', title: i18n.t('auth:login.failedTitle'), message: '' });

    const validate = () => {
        const newErrors: { email?: string; password?: string } = {};
        if (!email) newErrors.email = i18n.t('auth:login.emailRequired');
        if (!password) newErrors.password = i18n.t('auth:login.passwordRequired');
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleLogin = async (e: FormEvent) => {
        e.preventDefault();
        if (!validate()) return;

        // Backend treats email as case-insensitive — canonicalize on the client too.
        const result = await login(email.trim().toLowerCase(), password);
        if (result.success) {
            // Land back on whatever the guard bounced them off, else home.
            const from = (location.state as { from?: string } | null)?.from;
            navigate(from ?? '/home', { replace: true });
        } else {
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:login.failedTitle'),
                message: result.message || i18n.t('auth:login.failedMessage'),
            });
            setShowStatusModal(true);
        }
    };

    return (
        <AuthLayout>
            {/* ── Hero: centered brand logo ── */}
                <div className="mb-9">
                    <h1 className="text-4xl font-semibold tracking-tight text-white">{i18n.t('auth:login.welcomeBack')}</h1>
                    <p className="mt-3 text-sm leading-6 text-slate-400">{i18n.t('web:copy.loginTagline')} <span className="text-slate-200">{i18n.t('auth:brand')}.</span></p>
                </div>

                {/* ── Form card ── */}
                <form
                    onSubmit={handleLogin}
                    noValidate
                    className="w-full flex flex-col gap-5"
                >
                    <Input
                        label={i18n.t('auth:emailAddress')}
                        placeholder={i18n.t('auth:login.emailPlaceholder')}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        leftIcon={<Mail size={20} />}
                        error={errors.email}
                    />

                    <Input
                        label={i18n.t('auth:passwordLabel')}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        leftIcon={<Lock size={20} />}
                        rightIcon={showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        rightIconLabel={showPassword ? i18n.t("web:copy.hidePassword") : i18n.t("web:copy.showPassword")}
                        onRightIconClick={() => setShowPassword(!showPassword)}
                        error={errors.password}
                    />

                    <Link
                        to="/forgot-password"
                        className="self-end -mt-1 text-primary text-xs font-medium hover:text-primary-bright transition-colors"
                    >
                        {i18n.t('auth:login.forgotPassword')} </Link>

                    <Button
                        type="submit"
                        loading={isLoading}
                        size="lg"
                        className="mt-3 h-12 rounded-xl"
                    >
                        <span className="flex flex-row items-center justify-center gap-2">
                            <span className="text-primary-foreground font-semibold text-sm">{i18n.t('auth:login.logIn')} </span>
                            <ChevronRight size={18} />
                        </span>
                    </Button>
                </form>

                {/* ── Footer ── */}
                <div className="flex flex-row items-center justify-center mt-7 gap-1.5 text-sm">
                    <span className="text-slate-500">{i18n.t('auth:login.noAccount')}</span>
                    <Link to="/register" className="text-primary font-semibold hover:text-primary-bright transition-colors">
                        {i18n.t('auth:login.signUp')} </Link>
                </div>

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
