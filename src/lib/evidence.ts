import { MAX_FILE_SIZE } from './image';

/**
 * Media rules for match evidence. Web port of gamehubz-mobile/src/lib/evidence.ts — same limits,
 * same server contract (0 = image, 1 = video, a typed `evidenceItems` list next to the legacy flat
 * `evidences` URL list).
 *
 * The one real difference is compression. The phone transcodes a clip on the device before it is
 * sent; a browser has no equivalent short of shipping ffmpeg.wasm (~30 MB), which would dwarf the
 * rest of the app. So the web uploads clips as they are and instead enforces, up front, the limits
 * compression exists to meet: the server's per-file cap and the 90-second ceiling. Screen
 * recordings from a desktop capture tool land well inside both.
 */

/** Mirrors the server's per-file video cap. */
export const MAX_VIDEO_SIZE = 32 * 1024 * 1024;

/**
 * The whole multipart request is capped at 60 MB server-side (RequestSizeLimit on the evidence
 * endpoint). Mobile never gets near it because every clip is compressed; uncompressed web clips
 * can, so a batch is split into requests that each stay under this.
 */
export const MAX_EVIDENCE_REQUEST_BYTES = 55 * 1024 * 1024;

/** Longest clip accepted, in seconds — same number as mobile. */
export const MAX_VIDEO_DURATION_SECONDS = 90;

/** Matches the server enum: 0 = image, 1 = video. */
export const EVIDENCE_IMAGE = 0;
export const EVIDENCE_VIDEO = 1;

/**
 * Containers the server accepts (MatchService.AllowedVideoTypes). Enumerated, not prefix-matched,
 * so the file input's accept list and this check can't drift from what the upload will survive.
 */
export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/3gpp', 'video/webm'];

/** `accept` attribute for the evidence file input. */
export const EVIDENCE_ACCEPT = ['image/*', ...ALLOWED_VIDEO_TYPES].join(',');

export interface EvidenceItem {
    url: string;
    mediaType: number;
}

/**
 * Reconciles the two shapes the API can return.
 *
 * `evidenceItems` is the typed list; `evidences` is the flat URL list older clients read and which
 * the server still sends. When only the flat list is present every entry is an image, which is what
 * every row was before video existed.
 */
export function normalizeEvidenceItems(
    items: EvidenceItem[] | undefined | null,
    urls: string[] | undefined | null,
): EvidenceItem[] {
    if (items && items.length > 0) {
        return items
            .filter(i => !!i?.url)
            .map(i => ({ url: i.url, mediaType: i.mediaType === EVIDENCE_VIDEO ? EVIDENCE_VIDEO : EVIDENCE_IMAGE }));
    }

    return (urls ?? []).filter(Boolean).map(url => ({ url, mediaType: EVIDENCE_IMAGE }));
}

/** Reads `evidenceItems` off a dual-cased payload (camel or Pascal, and Pascal-cased fields inside). */
export function evidenceItemsFrom(payload: any): EvidenceItem[] | undefined {
    const raw = payload?.evidenceItems ?? payload?.EvidenceItems;
    if (!Array.isArray(raw)) return undefined;
    return raw.map((i: any) => ({ url: i?.url ?? i?.Url ?? '', mediaType: Number(i?.mediaType ?? i?.MediaType ?? 0) }));
}

/**
 * A still frame to show in the gallery tile for a clip.
 *
 * Swapping the extension asks Cloudinary for a poster, which costs one derived asset per video —
 * generated once, then CDN-cached forever. Anything that is not a Cloudinary video URL comes back
 * null, and the caller falls back to a plain placeholder tile.
 */
export function getVideoPosterUrl(url: string, width: number = 400): string | null {
    if (!url.includes('/video/upload/')) return null;

    const withoutExtension = url.replace(/\.[A-Za-z0-9]+$/, '');
    return withoutExtension.replace('/video/upload/', `/video/upload/w_${width},c_limit,q_auto/`) + '.jpg';
}

export function isVideoItem(item: EvidenceItem): boolean {
    return item.mediaType === EVIDENCE_VIDEO;
}

/** One picked file, validated and ready to be appended to a FormData. */
export interface PreparedEvidence {
    /** Object URL for the local preview. Revoke it (see releasePreparedEvidence) once it's gone. */
    uri: string;
    file: File;
    name: string;
    type: string;
    isVideo: boolean;
}

export type EvidenceRejectionReason = 'tooLong' | 'tooLarge' | 'failed' | 'unsupported';

export interface EvidenceRejection {
    name: string;
    reason: EvidenceRejectionReason;
}

export interface PreparedEvidenceResult {
    prepared: PreparedEvidence[];
    rejected: EvidenceRejection[];
}

function isVideoFile(file: File): boolean {
    if (file.type) return file.type.startsWith('video/');
    return /\.(mp4|mov|m4v|3gp|webm|mkv|avi)$/i.test(file.name);
}

/** Best guess at the content type the server will see, for files the browser couldn't type. */
function videoMimeFor(file: File): string {
    if (file.type) return file.type;
    const ext = /\.(\w+)$/.exec(file.name)?.[1]?.toLowerCase();
    switch (ext) {
        case 'mov': return 'video/quicktime';
        case 'm4v': return 'video/x-m4v';
        case '3gp': return 'video/3gpp';
        case 'webm': return 'video/webm';
        case 'mp4': return 'video/mp4';
        default: return '';
    }
}

/**
 * Reads a clip's duration from its metadata. Resolves null when the browser can't decode the
 * container (a .mov without the codec, say) — that is not a reason to refuse it: the server and
 * Cloudinary take formats a given browser can't play.
 */
function readVideoDuration(url: string): Promise<number | null> {
    return new Promise(resolve => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        const done = (value: number | null) => {
            video.removeAttribute('src');
            video.load();
            resolve(value);
        };
        const timer = window.setTimeout(() => done(null), 8000);
        video.onloadedmetadata = () => {
            window.clearTimeout(timer);
            done(Number.isFinite(video.duration) ? video.duration : null);
        };
        video.onerror = () => {
            window.clearTimeout(timer);
            done(null);
        };
        video.src = url;
    });
}

/**
 * Turns picked files into upload-ready entries. Anything that can't be sent is returned in
 * `rejected` rather than thrown, so a batch with one bad clip still uploads the rest.
 */
export async function prepareEvidenceForUpload(files: File[]): Promise<PreparedEvidenceResult> {
    const prepared: PreparedEvidence[] = [];
    const rejected: EvidenceRejection[] = [];

    for (let index = 0; index < files.length; index++) {
        const file = files[index];
        const name = file.name || `evidence-${index}`;

        if (!isVideoFile(file)) {
            prepared.push({ uri: URL.createObjectURL(file), file, name, type: file.type || 'image/jpeg', isVideo: false });
            continue;
        }

        const type = videoMimeFor(file);
        if (!ALLOWED_VIDEO_TYPES.includes(type.toLowerCase())) {
            rejected.push({ name, reason: 'unsupported' });
            continue;
        }

        if (file.size > MAX_VIDEO_SIZE) {
            rejected.push({ name, reason: 'tooLarge' });
            continue;
        }

        const uri = URL.createObjectURL(file);
        const duration = await readVideoDuration(uri);
        if (duration !== null && duration > MAX_VIDEO_DURATION_SECONDS) {
            URL.revokeObjectURL(uri);
            rejected.push({ name, reason: 'tooLong' });
            continue;
        }

        prepared.push({ uri, file, name, type, isVideo: true });
    }

    return { prepared, rejected };
}

/** Frees the object URLs behind local previews. */
export function releasePreparedEvidence(files: PreparedEvidence[]) {
    for (const f of files) URL.revokeObjectURL(f.uri);
}

/**
 * Size gate for stills, kept separate from the video path: an image over the cap is rejected
 * outright, while clips get their own checks in prepareEvidenceForUpload.
 */
export function isImageWithinLimit(file: File): boolean {
    if (isVideoFile(file)) return true;
    return file.size <= MAX_FILE_SIZE;
}

/**
 * Splits a batch into FormData-sized chunks under the request cap, in pick order. A single file
 * bigger than the cap still gets its own chunk — per-file limits already rejected anything that
 * could never go through.
 */
export function chunkEvidenceForUpload(files: PreparedEvidence[]): PreparedEvidence[][] {
    const chunks: PreparedEvidence[][] = [];
    let current: PreparedEvidence[] = [];
    let bytes = 0;

    for (const f of files) {
        if (current.length > 0 && bytes + f.file.size > MAX_EVIDENCE_REQUEST_BYTES) {
            chunks.push(current);
            current = [];
            bytes = 0;
        }
        current.push(f);
        bytes += f.file.size;
    }
    if (current.length > 0) chunks.push(current);
    return chunks;
}
