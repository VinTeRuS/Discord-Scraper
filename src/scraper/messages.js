import endpoints from '../api/endpoints.js';
import logger from '../utils/logger.js';
import { sleep } from '../utils/helpers.js';
import controller from '../utils/controller.js';

export async function fetchAllMessages(client, channelId, options = {}) {
    const {
        maxTotal = null,
        beforeId = null,
        afterId = null,
        excludeIds = [],
        onProgress = null,
    } = options;

    const allMessages = [];
    let lastId = beforeId;
    let hasMore = true;
    let batchCount = 0;
    let excluded = 0;

    while (hasMore) {
        if (controller.stopped) {
            logger.warn('Скачивание прервано');
            break;
        }

        await controller.waitWhilePaused();

        const params = { limit: 100 };
        if (lastId) params.before = lastId;
        if (afterId && !lastId) params.after = afterId;

        const messages = await client.get(endpoints.messages(channelId, params));

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            hasMore = false;
            break;
        }

        let filtered = messages;
        if (excludeIds.length > 0) {
            const before = filtered.length;
            filtered = filtered.filter(m => !excludeIds.includes(m.author?.id));
            excluded += before - filtered.length;
        }

        allMessages.push(...filtered);
        batchCount++;
        lastId = messages[messages.length - 1].id;

        if (onProgress) onProgress(allMessages.length, filtered);

        if (batchCount % 5 === 0) {
            logger.info(`Скачано: ${allMessages.length} сообщений...`);
        }

        if (maxTotal && allMessages.length >= maxTotal) {
            allMessages.splice(maxTotal);
            hasMore = false;
            break;
        }

        if (messages.length < 100) hasMore = false;
    }

    let msg = `Скачано ${allMessages.length} сообщений`;
    if (excluded > 0) msg += ` (исключено: ${excluded})`;
    logger.success(msg);

    return allMessages;
}

export async function fetchFromMultipleChannels(client, channels, options = {}) {
    const results = new Map();

    controller.start();
    logger.info('Управление: P — пауза, R — продолжить, Q — стоп');

    for (let i = 0; i < channels.length; i++) {
        if (controller.stopped) break;

        const channel = channels[i];
        logger.divider();
        logger.info(`[${i + 1}/${channels.length}] Канал: #${channel.name}`);

        try {
            const messages = await fetchAllMessages(client, channel.id, options);
            results.set(channel.id, { channel, messages });
        } catch (err) {
            logger.error(`Ошибка при скачивании #${channel.name}: ${err.message}`);
            results.set(channel.id, { channel, messages: [], error: err.message });
        }

        if (i < channels.length - 1) await sleep(1000);
    }

    controller.stop();
    return results;
}
