/**
 * Optimizes a Cloudinary URL by injecting transformation parameters.
 * If the URL is not a Cloudinary image, it returns the original URL.
 *
 * Ported from gamehubz-mobile/src/lib/image.ts.
 *
 * @param url The original image URL
 * @param width Optional width for scaling (default: 400)
 * @returns Optimized URL string
 */
export const getOptimizedCloudinaryUrl = (url: string | undefined, width: number = 400): string => {
    if (!url) return '';

    // Check if it's a Cloudinary URL
    if (url.includes('cloudinary.com') && url.includes('/image/upload/')) {
        // Transformation string: width, limit fit, auto quality, auto format
        const transformation = `w_${width},c_limit,q_auto,f_auto`;

        // Inject transformation after '/upload/'
        return url.replace('/image/upload/', `/image/upload/${transformation}/`);
    }

    return url;
};

export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB in bytes

/** Formats a byte size into a human-readable string (e.g., "1.2 MB"). */
export const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};
