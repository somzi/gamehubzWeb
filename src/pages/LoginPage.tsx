import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StatusModal } from '../components/modals/StatusModal';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.png';

/** Web port of gamehubz-mobile/src/screens/LoginScreen.tsx. */
export default function LoginPage() {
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
    }>({ type: 'error', title: 'Login Failed', message: '' });

    const validate = () => {
        const newErrors: { email?: string; password?: string } = {};
        if (!email) newErrors.email = 'Email is required';
        if (!password) newErrors.password = 'Password is required';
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
                title: 'Login Failed',
                message: result.message || 'Please check your credentials and try again.',
            });
            setShowStatusModal(true);
        }
    };

    return (
        <div className="relative min-h-full bg-background overflow-hidden">
            {/* Ambient emerald glow behind the hero — decoration only */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-[280px]"
                style={{
                    background:
                        'linear-gradient(to bottom, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0))',
                }}
            />

            <div className="relative flex min-h-screen flex-col items-center justify-center px-6 py-10">
                {/* ── Hero: centered brand logo ── */}
                <div className="flex flex-col items-center mb-10 mt-4">
                    <div className="mb-5 rounded-[28px] shadow-2xl shadow-primary/20">
                        <img
                            src={logo}
                            alt="GameHubz"
                            width={110}
                            height={110}
                            className="h-[110px] w-[110px] rounded-[28px] object-contain"
                        />
                    </div>

                    <h1 className="text-3xl font-black text-white mb-1 tracking-tight">Welcome Back!</h1>

                    <p className="text-slate-400 text-center px-10 text-xs leading-4 max-w-sm">
                        Sign in to continue your gaming journey with{' '}
                        <span className="text-primary font-bold">GameHubz</span>
                    </p>
                </div>

                {/* ── Form card ── */}
                <form
                    onSubmit={handleLogin}
                    noValidate
                    className="w-full max-w-sm flex flex-col gap-4 self-center bg-white/[0.02] border border-white/[0.05] rounded-3xl p-5"
                >
                    <Input
                        label="EMAIL ADDRESS"
                        placeholder="entered@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        leftIcon={<Mail size={20} />}
                        error={errors.email}
                    />

                    <Input
                        label="PASSWORD"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        leftIcon={<Lock size={20} />}
                        rightIcon={showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        rightIconLabel={showPassword ? 'Hide password' : 'Show password'}
                        onRightIconClick={() => setShowPassword(!showPassword)}
                        error={errors.password}
                    />

                    <Link
                        to="/forgot-password"
                        className="self-end -mt-1 text-primary text-xs font-black uppercase tracking-wide hover:text-primary-bright transition-colors"
                    >
                        Forgot Password?
                    </Link>

                    <Button
                        type="submit"
                        loading={isLoading}
                        size="lg"
                        className="mt-1 h-16 rounded-2xl shadow-lg shadow-primary/30"
                    >
                        <span className="flex flex-row items-center justify-center gap-2">
                            <span className="text-primary-foreground font-black text-lg">Log In</span>
                            <ChevronRight size={18} />
                        </span>
                    </Button>
                </form>

                {/* ── Footer ── */}
                <div className="flex flex-row items-center justify-center mt-8">
                    <span className="text-slate-500">Don't have an account?&nbsp;</span>
                    <Link to="/register" className="text-primary font-black hover:text-primary-bright transition-colors">
                        Sign Up
                    </Link>
                </div>
            </div>

            <StatusModal
                visible={showStatusModal}
                onClose={() => setShowStatusModal(false)}
                type={statusModalConfig.type}
                title={statusModalConfig.title}
                message={statusModalConfig.message}
            />
        </div>
    );
}
