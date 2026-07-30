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
    useDocumentTitle('Create Account');
    const navigate = useNavigate();
    const { register, login, isLoading } = useAuth();

    const regionOptions = [
        { label: 'North America', value: RegionType.NA },
        { label: 'Europe', value: RegionType.EUROPE },
        { label: 'Asia', value: RegionType.ASIA },
        { label: 'South America', value: RegionType.SA },
        { label: 'Africa', value: RegionType.AFRICA },
        { label: 'Oceania', value: RegionType.OCEANIA },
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
        if (!formData.username) newErrors.username = 'Username is required';
        if (!formData.nickName) newErrors.nickName = 'Nickname is required';
        if (!formData.email) newErrors.email = 'Email is required';
        if (!formData.password) newErrors.password = 'Password is required';
        if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
        if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
        // Region is required only when no country is chosen (country dictates region).
        if (!formData.country && formData.region === undefined) newErrors.region = 'Region or country is required';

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
                title: 'Account Created',
                message: 'Your account has been successfully created. Please log in.',
                onClose: () => navigate('/login'),
            });
            setShowStatusModal(true);
        } else {
            setStatusModalConfig({
                type: 'error',
                title: 'Registration Failed',
                message: result.message || 'Unable to create account. Please try again.',
            });
            setShowStatusModal(true);
        }
    };

    return (
        <AuthLayout align="top">
            {/* ── Hero ── */}
            <div className="w-full max-w-sm flex flex-row items-start mt-6 mb-8">
                <div className="flex-1 mr-4">
                    <div className="flex flex-row items-center gap-2 mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        <span className="text-slate-500 text-[10px] font-black uppercase tracking-[3px]">GameHubz</span>
                    </div>
                    <h1 className="text-white font-black tracking-tight text-[34px] leading-[38px]">Create account</h1>
                    <p className="text-slate-400 text-[13px] font-medium mt-3 leading-5">
                        Join the community and start competing at the highest level
                    </p>
                </div>
                <div className="w-14 h-14 shrink-0 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <UserPlus size={24} />
                </div>
            </div>

            <form onSubmit={handleRegister} noValidate className="w-full max-w-sm flex flex-col gap-5">
                {/* ── Account ── */}
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl p-4">
                    <SectionLabel icon={<AtSign size={13} />} title="Account" />
                    <div className="flex flex-col gap-4">
                        <Input
                            label="USERNAME"
                            placeholder="ProGamer123"
                            value={formData.username}
                            onChange={e => updateForm('username', e.target.value)}
                            autoComplete="username"
                            leftIcon={<User size={20} />}
                            error={errors.username}
                        />

                        <Input
                            label="NICKNAME"
                            placeholder="In-game nick"
                            value={formData.nickName}
                            onChange={e => updateForm('nickName', e.target.value)}
                            leftIcon={<IdCard size={20} />}
                            error={errors.nickName}
                        />

                        <Input
                            label="EMAIL ADDRESS"
                            placeholder="you@example.com"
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
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl p-4">
                    <SectionLabel icon={<Earth size={13} />} title="Player Profile" />
                    <div className="flex flex-col gap-4">
                        <CountryPicker
                            label="COUNTRY (OPTIONAL)"
                            placeholder="Select your country"
                            value={formData.country}
                            onSelect={handleSelectCountry}
                            error={errors.country}
                        />

                        {formData.country ? (
                            <div className="flex flex-row items-center -mt-1 ml-1 text-slate-500">
                                <Earth size={13} />
                                <span className="text-slate-500 text-xs font-medium ml-1.5">
                                    Region: {getRegionName(formData.region)} (from country)
                                </span>
                            </div>
                        ) : (
                            <SelectInput
                                label="REGION"
                                placeholder="Select your region"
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
                                label="FIRST NAME (OPT)"
                                placeholder="John"
                                value={formData.firstName}
                                onChange={e => updateForm('firstName', e.target.value)}
                                autoComplete="given-name"
                                containerClassName="flex-1 min-w-0"
                            />
                            <Input
                                label="LAST NAME (OPT)"
                                placeholder="Doe"
                                value={formData.lastName}
                                onChange={e => updateForm('lastName', e.target.value)}
                                autoComplete="family-name"
                                containerClassName="flex-1 min-w-0"
                            />
                        </div>
                    </div>
                </div>

                {/* ── Security ── */}
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl p-4">
                    <SectionLabel icon={<Lock size={13} />} title="Security" />
                    <div className="flex flex-col gap-4">
                        <Input
                            label="PASSWORD"
                            placeholder="••••••••"
                            value={formData.password}
                            onChange={e => updateForm('password', e.target.value)}
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            leftIcon={<Lock size={20} />}
                            rightIcon={showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            rightIconLabel={showPassword ? 'Hide password' : 'Show password'}
                            onRightIconClick={() => setShowPassword(!showPassword)}
                            error={errors.password}
                        />

                        <Input
                            label="CONFIRM PASSWORD"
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

                <Button type="submit" loading={isLoading} size="lg" className="mt-1 h-16 rounded-2xl shadow-lg shadow-primary/30">
                    <span className="flex flex-row items-center justify-center gap-2">
                        <span className="text-primary-foreground font-black text-lg">Create Account</span>
                        <ChevronRight size={18} />
                    </span>
                </Button>

                <div className="flex flex-row items-center justify-center mt-2 mb-4">
                    <span className="text-slate-500">Already have an account?&nbsp;</span>
                    <Link to="/login" className="text-primary font-black hover:text-primary-bright transition-colors">
                        Log In
                    </Link>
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
