import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';

/**
 * Temporary stand-in for screens not ported yet, so every route in the app resolves
 * while the port is in progress. Delete each usage as the real page lands.
 */
export default function PlaceholderPage({ title, mobileScreen }: { title: string; mobileScreen?: string }) {
    const { user, isAuthenticated, logout } = useAuth();

    return (
        <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
                <Construction size={40} className="text-primary" />
            </div>

            <h1 className="text-2xl font-bold text-foreground mb-2">{title}</h1>
            <p className="text-muted-foreground max-w-sm text-sm leading-6">
                Not ported yet.
                {mobileScreen && (
                    <>
                        {' '}
                        Mobile source: <code className="text-slate-300">{mobileScreen}</code>
                    </>
                )}
            </p>

            {isAuthenticated && (
                <div className="mt-8 flex flex-col items-center gap-4">
                    <p className="text-sm text-slate-400">
                        Signed in as <span className="text-primary font-bold">{user?.nickName || user?.username}</span>
                    </p>
                    <Button variant="outline" onClick={() => logout()}>
                        Log out
                    </Button>
                </div>
            )}

            {!isAuthenticated && (
                <Link to="/login" className="mt-8 text-primary font-black hover:text-primary-bright transition-colors">
                    Back to login
                </Link>
            )}
        </div>
    );
}
