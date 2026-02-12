import endpoints from '../api/endpoints.js';
import logger from '../utils/logger.js';
import { sleep } from '../utils/helpers.js';

export async function fetchAllMessages(client, channelId, options = {}) {
    const {
        maxTotal = null,
        beforeId = null,
        afterId = null,
        onProgress = null,
    } = options;

    const allMessages = [];
    let lastId = beforeId;
    let hasMore = true;
    let batchCount = 0;

    logger.info(`Начинаю скачивание сообщений из канала ${channelId}...`);

    while (hasMore) {
        const params = { limit: 100 };
        if (lastId) params.before = lastId;
        if (afterId && !lastId) params.after = afterId;

        const messages = await client.get(endpoints.messages(channelId, params));

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            hasMore = false;
            break;
        }

        allMessages.push(...messages);
        batchCount++;
        lastId = messages[messages.length - 1].id;

        if (onProgress) {
            onProgress(allMessages.length, messages);
        }

        if (batchCount % 5 === 0) {
            logger.info(`Скачано: ${allMessages.length} сообщений...`);
        }

        if (maxTotal && allMessages.length >= maxTotal) {
            allMessages.splice(maxTotal);
            hasMore = false;
            break;
        }

        if (messages.length < 100) {
            hasMore = false;
        }
    }

    logger.success(`Скачано ${allMessages.length} сообщений из канала`);
    return allMessages;
}

export async function fetchFromMultipleChannels(client, channels, options = {}) {
    const results = new Map();

    for (let i = 0; i < channels.length; i++) {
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

        if (i < channels.length - 1) {
            await sleep(1000);
        }
    }

    return results;
}
