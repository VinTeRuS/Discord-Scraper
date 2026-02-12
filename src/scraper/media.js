import { join, extname } from 'path';
import { existsSync } from 'fs';
import logger from '../utils/logger.js';
import { ensureDir, sanitizeFilename, formatSize, sleep } from '../utils/helpers.js';

export function extractMediaFromMessages(messages) {
    const media = [];

    for (const msg of messages) {
        if (msg.attachments?.length > 0) {
            for (const att of msg.attachments) {
                media.push({
                    url: att.url,
                    filename: att.filename,
                    size: att.size || 0,
                    messageId: msg.id,
                    type: getMediaType(att.filename),
                });
            }
        }

        if (msg.embeds?.length > 0) {
            for (const embed of msg.embeds) {
                if (embed.image?.url) {
                    const filename = extractFilenameFromUrl(embed.image.url) || `embed_image_${msg.id}.png`;
                    media.push({
                        url: embed.image.url,
                        filename,
                        size: 0,
                        messageId: msg.id,
                        type: 'image',
                    });
                }
                if (embed.video?.url && embed.video.url.includes('cdn.discordapp.com')) {
                    const filename = extractFilenameFromUrl(embed.video.url) || `embed_video_${msg.id}.mp4`;
                    media.push({
                        url: embed.video.url,
                        filename,
                        size: 0,
                        messageId: msg.id,
                        type: 'video',
                    });
                }
                if (embed.thumbnail?.url && embed.thumbnail.url.includes('cdn.discordapp.com')) {
                    const filename = extractFilenameFromUrl(embed.thumbnail.url) || `embed_thumb_${msg.id}.png`;
                    media.push({
                        url: embed.thumbnail.url,
                        filename,
                        size: 0,
                        messageId: msg.id,
                        type: 'image',
                    });
                }
            }
        }

        if (msg.sticker_items?.length > 0) {
            for (const sticker of msg.sticker_items) {
                const ext = sticker.format_type === 1 ? 'png' : sticker.format_type === 2 ? 'apng' : 'json';
                media.push({
                    url: `https://media.discordapp.net/stickers/${sticker.id}.${ext}`,
                    filename: `sticker_${sticker.name}.${ext}`,
                    size: 0,
                    messageId: msg.id,
                    type: 'sticker',
                });
            }
        }
    }

    return media;
}

export async function downloadMedia(client, messages, outputDir, options = {}) {
    const {
        downloadImages = true,
        downloadVideos = true,
        downloadFiles = true,
        maxFileSizeMB = 50,
    } = options;

    const mediaDir = join(outputDir, 'media');
    ensureDir(mediaDir);

    const allMedia = extractMediaFromMessages(messages);

    const filtered = allMedia.filter(m => {
        if (m.type === 'image' && !downloadImages) return false;
        if (m.type === 'video' && !downloadVideos) return false;
        if (m.type === 'file' && !downloadFiles) return false;
        if (m.size > maxFileSizeMB * 1024 * 1024 && maxFileSizeMB > 0) return false;
        return true;
    });

    if (filtered.length === 0) {
        logger.info('Медиа-файлов для скачивания не найдено');
        return { downloaded: 0, skipped: 0, failed: 0, totalSize: 0 };
    }

    logger.info(`Найдено ${filtered.length} медиа-файлов для скачивания`);

    let downloaded = 0;
    let skipped = 0;
    let failed = 0;
    let totalSize = 0;

    for (let i = 0; i < filtered.length; i++) {
        const media = filtered[i];
        const safeName = sanitizeFilename(`${media.messageId}_${media.filename}`);
        const outputPath = join(mediaDir, safeName);

        if (existsSync(outputPath)) {
            skipped++;
            continue;
        }

        logger.progress(i + 1, filtered.length, safeName);

        const success = await client.download(media.url, outputPath);
        if (success) {
            downloaded++;
            totalSize += media.size;
        } else {
            failed++;
        }

        await sleep(200);
    }

    logger.divider();
    logger.success(`Медиа: скачано ${downloaded}, пропущено ${skipped}, ошибок ${failed}`);
    if (totalSize > 0) {
        logger.info(`Общий размер: ~${formatSize(totalSize)}`);
    }

    return { downloaded, skipped, failed, totalSize };
}

function getMediaType(filename) {
    const ext = extname(filename).toLowerCase();
    const imageExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico'];
    const videoExts = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];

    if (imageExts.includes(ext)) return 'image';
    if (videoExts.includes(ext)) return 'video';
    return 'file';
}

function extractFilenameFromUrl(url) {
    try {
        const urlObj = new URL(url);
        const parts = urlObj.pathname.split('/');
        return parts[parts.length - 1] || null;
    } catch {
        return null;
    }
}
