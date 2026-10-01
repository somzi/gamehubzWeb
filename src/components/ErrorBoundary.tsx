import i18n from '../i18n';
import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
    children: React.ReactNode;
    /**
     * `app` fills the viewport (the root boundary, which has no chrome around it);
     * `route` sits inside AppShell's content column so the sidebar and tab bar survive.
     */
    variant?: 'app' | 'route';
    /**
     * Change this to clear a *caught* error — AppShell passes the pathname, so navigating away
     * from a crashed page is a second way out alongside "Try again". Deliberately not a `key`:
     * a key would also remount the healthy subtree on every navigation, which would throw away
     * page state whenever a route param changed. This only fires while the fallback is showing.
     */
    resetKey?: string;
}

interface State {
    error: Error | null;
}

/**
 * Web port of gamehubz-mobile/src/components/ErrorBoundary.tsx.
 *
 * Catches any render / lifecycle error thrown by a descendant and shows a fallback instead of
 * the app crashing to a blank page — on the web a render throw unmounts the whole tree, so
 * without this the user is left staring at `<div id="root">` with no way out but a manual
 * reload. "Try again" clears the error state and re-renders; if the cause was transient (a bad
 * server payload, a race, a one-off render bug) the app recovers in place.
 *
 * Class component because that is the only API React provides for catching render-time errors;
 * there is no hook equivalent.
 *
 * Note what this does NOT catch, so nobody reads a green page as proof the app is safe: errors
 * thrown in event handlers, in `setTimeout`, or inside a rejected promise never reach a
 * boundary. Async failures in this app are react-query's job and are surfaced per-screen.
 */
export class ErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null };

    private onLanguageChanged = () => this.forceUpdate();

    componentDidMount() {
        i18n.on('languageChanged', this.onLanguageChanged);
    }

    componentWillUnmount() {
        i18n.off('languageChanged', this.onLanguageChanged);
    }

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        // React already prints its own report; this adds one grep-able tag and keeps the
        // component stack next to it, which is what makes a minified production trace usable.
        // eslint-disable-next-line no-console
        console.error('[ErrorBoundary] Render error:', error, info.componentStack);
    }

    componentDidUpdate(prevProps: Props) {
        // A boundary never clears itself. Without this, a crashed page would keep its fallback
        // mounted while the user clicked around the sidebar and nothing else ever rendered.
        if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
            this.reset();
        }
    }

    reset = () => this.setState({ error: null });

    render() {
        if (!this.state.error) return this.props.children;

        const message = this.state.error.message || i18n.t("common:app.unexpectedCrash");
        const isApp = this.props.variant !== 'route';

        return (
            <div
                role="alert"
                className={
                    isApp
                        ? 'min-h-screen bg-background flex flex-col items-center justify-center px-6'
                        : 'min-h-[60vh] flex flex-col items-center justify-center px-6 py-16'
                }
            >
                <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
                    <AlertTriangle size={28} className="text-destructive" />
                </div>
                <p className="text-lg font-semibold text-foreground mb-2 text-center">{i18n.t("common:app.somethingWentWrong")}</p>
                <p className="text-xs text-slate-500 text-center mb-6 leading-5 max-w-md break-words">
                    {message}
                </p>
                <div className="flex flex-row items-center gap-3">
                    <button
                        type="button"
                        onClick={this.reset}
                        className="px-6 py-3 rounded-2xl bg-primary/15 border border-primary/30 text-sm font-bold text-primary hover:bg-primary/25 transition-colors"
                    >
                        {i18n.t("common:app.tryAgain")}{' '}</button>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-6 py-3 rounded-2xl bg-white/5 border border-white/10 text-sm font-bold text-slate-300 hover:text-foreground transition-colors"
                    >
                        {i18n.t("web:copy.reload")}{' '}</button>
                </div>
                <p className="text-[10px] text-slate-700 text-center mt-8 leading-4">
                    {i18n.t("web:copy.reloadHint")}{' '}</p>
            </div>
        );
    }
}
