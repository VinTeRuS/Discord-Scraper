import endpoints from '../api/endpoints.js';
import logger from '../utils/logger.js';

export async function fetchGuilds(client) {
    logger.info('Загрузка списка серверов...');
    const guilds = await client.get(endpoints.myGuilds());

    if (!guilds || !Array.isArray(guilds)) {
        logger.error('Не удалось получить список серверов');
        return [];
    }

    logger.success(`Найдено серверов: ${guilds.length}`);
    return guilds.sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchChannels(client, guildId) {
    logger.info('Загрузка каналов...');
    const channels = await client.get(endpoints.guildChannels(guildId));

    if (!channels || !Array.isArray(channels)) {
        logger.error('Не удалось получить каналы');
        return [];
    }

    const textChannels = channels
        .filter(ch => [0, 5, 15].includes(ch.type))
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    const categories = channels
        .filter(ch => ch.type === 4)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    const grouped = [];

    const uncategorized = textChannels.filter(ch => !ch.parent_id);
    if (uncategorized.length > 0) {
        grouped.push({ category: null, channels: uncategorized });
    }

    for (const cat of categories) {
        const catChannels = textChannels.filter(ch => ch.parent_id === cat.id);
        if (catChannels.length > 0) {
            grouped.push({ category: cat, channels: catChannels });
        }
    }

    logger.success(`Найдено текстовых каналов: ${textChannels.length}`);
    return { all: textChannels, grouped };
}

export async function fetchDMChannels(client) {
    logger.info('Загрузка личных сообщений...');
    const channels = await client.get(endpoints.myChannels());

    if (!channels || !Array.isArray(channels)) {
        logger.error('Не удалось получить ЛС');
        return [];
    }

    const dmChannels = channels
        .filter(ch => [1, 3].includes(ch.type))
        .map(ch => {
            if (ch.type === 1 && ch.recipients?.length > 0) {
                ch.displayName = ch.recipients[0].global_name || ch.recipients[0].username;
            } else if (ch.type === 3) {
                ch.displayName = ch.name || ch.recipients?.map(r => r.username).join(', ') || 'Group DM';
            }
            return ch;
        })
        .sort((a, b) => {
            const aTime = a.last_message_id || '0';
            const bTime = b.last_message_id || '0';
            return bTime.localeCompare(aTime);
        });

    logger.success(`Найдено ЛС/групп: ${dmChannels.length}`);
    return dmChannels;
}
