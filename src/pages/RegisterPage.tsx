import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    AtSign,
    ChevronRight,
    Earth,
    Eye,
    EyeOff,
    IdCard,
    Lock,
    Mail,
    User,
    UserPlus,
} from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { SelectInput } from '../components/ui/SelectInput';
import { CountryPicker } from '../components/ui/CountryPicker';
import { SectionLabel } from '../components/ui/SectionLabel';
import { StatusModal } from '../components/modals/StatusModal';
import { AuthLayout } from '../components/layout/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { RegionType } from '../types/auth';
import type { Country } from '../types/auth';
import { getCountries, getRegionName } from '../lib/countries';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Web port of gamehubz-mobile/src/screens/RegisterScreen.tsx. */
export default function RegisterPage() {
    useTranslation('auth');
    useDocumentTitle(i18n.t('auth:register.createAccountButton'));
    const navigate = useNavigate();
    const { register, login, isLoading } = useAuth();

    const regionOptions = [
        { label: i18n.t('auth:region.northAmerica'), value: RegionType.NA },
        { label: i18n.t('auth:region.europe'), value: RegionType.EUROPE },
        { label: i18n.t('auth:region.asia'), value: RegionType.ASIA },
        { label: i18n.t('auth:region.southAmerica'), value: RegionType.SA },
        { label: i18n.t('auth:region.africa'), value: RegionType.AFRICA },
        { label: i18n.t('auth:region.oceania'), value: RegionType.OCEANIA },
    ];

    // Form state
    const [formData, setFormData] = useState({
        username: '',
        nickName: '',
        email: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        lastName: '',
        region: undefined as RegionType | undefined,
        country: undefined as string | undefined,
    });

    // Country list (to derive region from the chosen country — country dictates region).
    const [countries, setCountries] = useState<Country[]>([]);
    useEffect(() => {
        getCountries().then(setCountries).catch(() => { });
    }, []);

    const handleSelectCountry = (code: string) => {
        const region = countries.find(c => c.code === code)?.region;
        setFormData(prev => ({ ...prev, country: code, region: region ?? prev.region }));
        setErrors(prev => ({ ...prev, region: undefined, country: undefined }));
    };

    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState<Record<string, string | undefined>>({});
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
        onClose?: () => void;
    }>({ type: 'success', title: '', message: '' });

    const updateForm = (key: keyof typeof formData, value: any) => {
        setFormData(prev => ({ ...prev, [key]: value }));
        // Clear error when user types
        if (errors[key]) {
            setErrors(prev => ({ ...prev, [key]: undefined }));
        }
    };

    const validate = () => {
        const newErrors: Record<string, string | undefined> = {};
        if (!formData.username) newErrors.username = i18n.t('auth:register.usernameRequired');
        if (!formData.nickName) newErrors.nickName = i18n.t('auth:register.nicknameRequired');
        if (!formData.email) newErrors.email = i18n.t('auth:register.emailRequired');
        if (!formData.password) newErrors.password = i18n.t('auth:register.passwordRequired');
        if (formData.password.length < 6) newErrors.password = i18n.t('auth:register.passwordMinLength');
        if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = i18n.t('auth:register.passwordsDoNotMatch');
        // Region is required only when no country is chosen (country dictates region).
        if (!formData.country && formData.region === undefined) newErrors.region = i18n.t('auth:register.regionRequired');

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleRegister = async (e: FormEvent) => {
        e.preventDefault();
        if (!validate()) return;

        // Backend stores email lowercased — canonicalize on the client to keep register + login in sync.
        const normalizedEmail = formData.email.trim().toLowerCase();

        const payload = {
            userName: formData.username,
            nickName: formData.nickName,
            email: normalizedEmail,
            password: formData.password,
            region: formData.region,
            country: formData.country,
            firstName: formData.firstName || '',
            lastName: formData.lastName || '',
            userRoleId: '6AB87F80-2DE2-4F95-BCE5-7B86F38E426F',
        };

        const result = await register(payload);
        if (result.success) {
            // Auto-login so the user lands straight in the app.
            const loginResult = await login(normalizedEmail, formData.password);
            if (loginResult.success) {
                navigate('/home', { replace: true });
                return;
            }

            // Account created but auto-login failed (e.g. needs verification) — send to Login.
            setStatusModalConfig({
                type: 'success',
                title: i18n.t('auth:register.createdTitle'),
                message: i18n.t('auth:register.createdMessage'),
                onClose: () => navigate('/login'),
            });
            setShowStatusModal(true);
        } else {
            setStatusModalConfig({
                type: 'error',
                title: i18n.t('auth:register.failedTitle'),
                message: result.message || i18n.t('auth:register.failedMessage'),
            });
            setShowStatusModal(true);
        }
    };

    return (
        <AuthLayout align="top">
            {/* ── Hero ── */}
            <div className="w-full max-w-xl flex flex-row items-start mt-6 mb-8">
                <div className="flex-1 mr-4">
                    <div className="flex flex-row items-center gap-2 mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        <span className="text-slate-500 text-[10px] font-semibold uppercase tracking-[3px]">{i18n.t('auth:brand')} </span>
                    </div>
                    <h1 className="text-white font-semibold tracking-tight text-[34px] leading-[38px]">{i18n.t('auth:register.createAccount')} </h1>
                    <p className="text-slate-400 text-[13px] font-medium mt-3 leading-5">
                        {i18n.t('auth:register.tagline')} </p>
                </div>
                <div className="w-14 h-14 shrink-0 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <UserPlus size={24} />
                </div>
            </div>

            <form onSubmit={handleRegister} noValidate className="w-full max-w-xl flex flex-col gap-5">
                {/* ── Account ── */}
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-4">
                    <SectionLabel icon={<AtSign size={13} />} title={i18n.t('auth:register.sectionAccount')} />
                    <div className="flex flex-col gap-4">
                        <Input
                            label={i18n.t('auth:register.usernameLabel')}
                            placeholder={i18n.t('auth:register.usernamePlaceholder')}
                            value={formData.username}
                            onChange={e => updateForm('username', e.target.value)}
                            autoComplete="username"
                            leftIcon={<User size={20} />}
                            error={errors.username}
                        />

                        <Input
                            label={i18n.t('auth:register.nicknameLabel')}
                            placeholder={i18n.t('auth:register.nicknamePlaceholder')}
                            value={formData.nickName}
                            onChange={e => updateForm('nickName', e.target.value)}
                            leftIcon={<IdCard size={20} />}
                            error={errors.nickName}
                        />

                        <Input
                            label={i18n.t('auth:emailAddress')}
                            placeholder={i18n.t('auth:register.emailPlaceholder')}
                            value={formData.email}
                            onChange={e => updateForm('email', e.target.value)}
                            type="email"
                            autoComplete="email"
                            autoCapitalize="none"
                            leftIcon={<Mail size={20} />}
                            error={errors.email}
                        />
                    </div>
                </div>

                {/* ── Player profile ── */}
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-4">
                    <SectionLabel icon={<Earth size={13} />} title={i18n.t('auth:register.sectionPlayerProfile')} />
                    <div className="flex flex-col gap-4">
                        <CountryPicker
                            label={i18n.t('auth:register.countryLabel')}
                            placeholder={i18n.t('auth:register.countryPlaceholder')}
                            value={formData.country}
                            onSelect={handleSelectCountry}
                            error={errors.country}
                        />

                        {formData.country ? (
                            <div className="flex flex-row items-center -mt-1 ml-1 text-slate-500">
                                <Earth size={13} />
                                <span className="text-slate-500 text-xs font-medium ml-1.5">
                                    {i18n.t("web:copy.region")}{' '}{getRegionName(formData.region)} {' '}{i18n.t("web:copy.fromCountry")}{' '}</span>
                            </div>
                        ) : (
                            <SelectInput
                                label={i18n.t('auth:register.regionLabel')}
                                placeholder={i18n.t('auth:register.regionPlaceholder')}
                                options={regionOptions}
                                value={formData.region}
                                onSelect={val => updateForm('region', val)}
                                leftIcon={<Earth size={20} />}
                                error={errors.region}
                                className="mb-1"
                            />
                        )}

                        <div className="flex flex-row gap-3">
                            <Input
                                label={i18n.t('auth:register.firstNameLabel')}
                                placeholder={i18n.t('auth:register.firstNamePlaceholder')}
                                value={formData.firstName}
                                onChange={e => updateForm('firstName', e.target.value)}
                                autoComplete="given-name"
                                containerClassName="flex-1 min-w-0"
                            />
                            <Input
                                label={i18n.t('auth:register.lastNameLabel')}
                                placeholder={i18n.t('auth:register.lastNamePlaceholder')}
                                value={formData.lastName}
                                onChange={e => updateForm('lastName', e.target.value)}
                                autoComplete="family-name"
                                containerClassName="flex-1 min-w-0"
                            />
                        </div>
                    </div>
                </div>

                {/* ── Security ── */}
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-4">
                    <SectionLabel icon={<Lock size={13} />} title={i18n.t('auth:register.sectionSecurity')} />
                    <div className="flex flex-col gap-4">
                        <Input
                            label={i18n.t('auth:passwordLabel')}
                            placeholder="••••••••"
                            value={formData.password}
                            onChange={e => updateForm('password', e.target.value)}
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            leftIcon={<Lock size={20} />}
                            rightIcon={showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            rightIconLabel={showPassword ? i18n.t("web:copy.hidePassword") : i18n.t("web:copy.showPassword")}
                            onRightIconClick={() => setShowPassword(!showPassword)}
                            error={errors.password}
                        />

                        <Input
                            label={i18n.t('auth:register.confirmPasswordLabel')}
                            placeholder="••••••••"
                            value={formData.confirmPassword}
                            onChange={e => updateForm('confirmPassword', e.target.value)}
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            leftIcon={<Lock size={20} />}
                            error={errors.confirmPassword}
                        />
                    </div>
                </div>

                <Button type="submit" loading={isLoading} size="lg" className="mt-1 h-12 rounded-xl">
                    <span className="flex flex-row items-center justify-center gap-2">
                        <span className="text-primary-foreground font-semibold text-sm">{i18n.t('auth:register.createAccount')} </span>
                        <ChevronRight size={18} />
                    </span>
                </Button>

                <div className="flex flex-row items-center justify-center mt-2 mb-4">
                    <span className="text-slate-500">{i18n.t('auth:register.haveAccount')}</span>
                    <Link to="/login" className="text-primary font-semibold hover:text-primary-bright transition-colors">
                        {i18n.t('auth:register.logIn')} </Link>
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
        </AuthLayout>
    );
}
