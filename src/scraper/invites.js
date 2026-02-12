import endpoints from '../api/endpoints.js';
import logger from '../utils/logger.js';
import { sleep } from '../utils/helpers.js';

export function extractInviteCode(input) {
    const patterns = [
        /discord\.gg\/([a-zA-Z0-9-]+)/,
        /discord\.com\/invite\/([a-zA-Z0-9-]+)/,
        /discordapp\.com\/invite\/([a-zA-Z0-9-]+)/,
    ];

    for (const pattern of patterns) {
        const match = input.match(pattern);
        if (match) return match[1];
    }

    if (/^[a-zA-Z0-9-]+$/.test(input)) return input;
    return null;
}

export async function getInviteInfo(client, code) {
    const info = await client.get(endpoints.inviteInfo(code));
    if (!info) return null;

    return {
        code: info.code,
        guildId: info.guild?.id,
        guildName: info.guild?.name,
        channelId: info.channel?.id,
        channelName: info.channel?.name,
        memberCount: info.approximate_member_count,
        onlineCount: info.approximate_presence_count,
    };
}

export async function joinServer(client, code) {
    try {
        const result = await client.post(endpoints.acceptInvite(code));

        if (result?.guild) {
            logger.success(`Вступил: ${result.guild.name}`);
            return { success: true, guildId: result.guild.id, guildName: result.guild.name };
        }

        return { success: true, guildId: result?.guild?.id, guildName: result?.guild?.name };
    } catch (err) {
        logger.error(`Не удалось вступить: ${err.message}`);
        return { success: false, error: err.message };
    }
}

export async function joinMultipleServers(client, inviteLinks) {
    const results = [];

    for (let i = 0; i < inviteLinks.length; i++) {
        const link = inviteLinks[i].trim();
        if (!link) continue;

        logger.divider();
        logger.info(`[${i + 1}/${inviteLinks.length}] ${link}`);

        const code = extractInviteCode(link);
        if (!code) {
            logger.error(`Невалидная ссылка: ${link}`);
            results.push({ link, success: false, error: 'Invalid link' });
            continue;
        }

        const info = await getInviteInfo(client, code);
        if (!info) {
            results.push({ link, code, success: false, error: 'Invite not found' });
            continue;
        }

        logger.info(`Сервер: ${info.guildName} (${info.memberCount} участников)`);

        const joinResult = await joinServer(client, code);
        results.push({ link, code, ...info, ...joinResult });

        if (i < inviteLinks.length - 1) await sleep(3000);
    }

    return results;
}
