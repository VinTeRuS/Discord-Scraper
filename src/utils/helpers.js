import { mkdirSync, existsSync } from 'fs';
import { join } from 'path';

export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function sanitizeFilename(name) {
    return name
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 200);
}

export function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleString('ru-RU', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

export function formatDateForFile(date = new Date()) {
    return date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

export function ensureDir(dirPath) {
    if (!existsSync(dirPath)) {
        mkdirSync(dirPath, { recursive: true });
    }
}

export function buildOutputPath(baseDir, guildName, channelName) {
    const guildDir = sanitizeFilename(guildName);
    const channelDir = sanitizeFilename(channelName);
    const outputPath = join(baseDir, guildDir, channelDir);
    ensureDir(outputPath);
    return outputPath;
}

export function formatSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
    }
    return `${size.toFixed(1)} ${units[unitIndex]}`;
}

export function chunk(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}
