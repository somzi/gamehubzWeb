import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { Globe, Lock, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/Toggle';
import { cn } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/modals/EditHubModal.tsx.
 *
 * Discord webhook + notification settings live on their own screen (ManageHubDiscordPage) on both
 * platforms — this modal only edits the hub's identity.
 */
interface EditHubModalProps {
    visible: boolean;
    initialName: string;
    initialDescription: string;
    initialIsPublic?: boolean;
    onClose: () => void;
    onSave: (name: string, description: string, isPublic: boolean) => Promise<void>;
}

export function EditHubModal({
    visible,
    initialName,
    initialDescription,
    initialIsPublic = true,
    onClose,
    onSave,
}: EditHubModalProps) {
    useTranslation();
    const [name, setName] = useState(initialName);
    const [description, setDescription] = useState(initialDescription);
    const [isPublic, setIsPublic] = useState(initialIsPublic);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (visible) {
            setName(initialName);
            setDescription(initialDescription);
            setIsPublic(initialIsPublic);
        }
    }, [visible, initialName, initialDescription, initialIsPublic]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSaving) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, isSaving, onClose]);

    if (!visible) return null;

    // Mobile closes the modal whether the save succeeded or not — the caller owns error
    // reporting (a StatusModal on the manage screen), so this keeps that split.
    const handleSave = async () => {
        if (!name.trim() || isSaving) return;
        setIsSaving(true);
        try {
            await onSave(name, description, isPublic);
        } finally {
            setIsSaving(false);
            onClose();
        }
    };

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-pine/40 backdrop-blur-[3px] p-5 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("hub:edit.title")}
        >
            <button
                type="button"
                aria-label={i18n.t("common:close")}
                className="absolute inset-0 cursor-default"
                onClick={isSaving ? undefined : onClose}
            />

            <div className="relative bg-card rounded-xl p-6 w-full max-w-md max-h-[88vh] flex flex-col border border-ink/[0.06] shadow-2xl animate-scale-in">
                <div className="flex flex-row justify-between items-center mb-5">
                    <h2 className="text-xl font-semibold text-ink">{i18n.t("hub:edit.title")}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        aria-label={i18n.t("common:close")}
                        className="w-8 h-8 rounded-xl bg-ink/[0.05] flex items-center justify-center text-ink-4 hover:text-foreground transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="overflow-y-auto min-h-0">
                    <div className="mb-4">
                        <label htmlFor="edit-hub-name" className="block text-xs font-semibold text-ink-4 mb-2">
                            {i18n.t("hub:list.hubName")}{' '}</label>
                        <input
                            id="edit-hub-name"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder={i18n.t("hub:edit.hubNamePlaceholder")}
                            className="w-full bg-ink/[0.03] p-3.5 rounded-xl text-ink border border-ink/[0.06] text-sm outline-none focus:border-primary/40 placeholder:text-ink-5"
                        />
                    </div>

                    <div className="mb-5">
                        <label htmlFor="edit-hub-description" className="block text-xs font-semibold text-ink-4 mb-2">
                            {i18n.t("hub:list.description")}{' '}</label>
                        <textarea
                            id="edit-hub-description"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder={i18n.t("hub:edit.descriptionPlaceholder")}
                            rows={4}
                            className="w-full bg-ink/[0.03] p-3.5 rounded-xl text-ink border border-ink/[0.06] text-sm h-24 resize-none outline-none focus:border-primary/40 placeholder:text-ink-5"
                        />
                    </div>

                    <div className="h-px bg-ink/5 mb-5" />

                    <p className="text-xs font-semibold text-ink-4 mb-2">{i18n.t("hub:list.privacy")}</p>
                    <div className="bg-ink/[0.03] p-4 rounded-xl border border-ink/[0.06]">
                        <div className="flex flex-row items-center justify-between gap-3">
                            <div className="flex flex-row items-center gap-3 flex-1 min-w-0">
                                <span
                                    className={cn(
                                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                                        isPublic ? 'bg-emerald-500/10 text-primary' : 'bg-amber-500/10 text-warning',
                                    )}
                                >
                                    {isPublic ? <Globe size={18} /> : <Lock size={18} />}
                                </span>
                                <div className="flex-1 min-w-0">
                                    <p className="text-ink font-bold text-sm">{isPublic ? i18n.t("hub:list.publicHub") : i18n.t("hub:list.privateHub")}</p>
                                    <p className="text-ink-4 text-xs mt-0.5">
                                        {isPublic ? i18n.t("hub:list.publicHint") : i18n.t("hub:list.privateHint")}
                                    </p>
                                </div>
                            </div>
                            <Toggle
                                value={isPublic}
                                onValueChange={setIsPublic}
                                activeColor="rgb(var(--primary))"
                                inactiveColor="rgb(var(--warning))"
                                label={isPublic ? i18n.t("web:copy.makePrivate") : i18n.t("web:copy.makePublic")}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-row gap-3 mt-6">
                    <Button variant="secondary" onClick={onClose} className="flex-1" disabled={isSaving}>
                        {i18n.t("common:cancel")}{' '}</Button>
                    <Button onClick={handleSave} className="flex-1" disabled={isSaving || !name.trim()}>
                        {isSaving ? i18n.t("hub:edit.saving") : i18n.t("common:save")}
                    </Button>
                </div>
            </div>
        </div>
    );
}
