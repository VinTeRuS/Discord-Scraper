import { writeFileSync } from 'fs';
import { join } from 'path';
import logger from '../utils/logger.js';
import { formatDateForFile } from '../utils/helpers.js';

export function exportToJson(messages, outputDir, metadata = {}) {
    const filename = `messages_${formatDateForFile()}.json`;
    const filepath = join(outputDir, filename);

    const editedCount = messages.filter(m => m.edited_timestamp).length;

    const data = {
        meta: {
            guild: metadata.guildName || 'Unknown',
            channel: metadata.channelName || 'Unknown',
            channelId: metadata.channelId || null,
            exportedAt: new Date().toISOString(),
            messageCount: messages.length,
            editedCount,
            dateRange: messages.length > 0
                ? { from: messages[messages.length - 1]?.timestamp, to: messages[0]?.timestamp }
                : null,
        },
        messages: messages.map(msg => ({
            id: msg.id,
            author: {
                id: msg.author.id,
                username: msg.author.username,
                globalName: msg.author.global_name || null,
                avatar: msg.author.avatar,
                bot: msg.author.bot || false,
            },
            content: msg.content,
            timestamp: msg.timestamp,
            edited: msg.edited_timestamp ? true : false,
            editedTimestamp: msg.edited_timestamp || null,
            attachments: msg.attachments?.map(a => ({
                id: a.id,
                filename: a.filename,
                url: a.url,
                size: a.size,
                contentType: a.content_type,
            })) || [],
            embeds: msg.embeds?.map(e => ({
                title: e.title,
                description: e.description,
                url: e.url,
                color: e.color,
                image: e.image?.url,
                thumbnail: e.thumbnail?.url,
            })) || [],
            reactions: msg.reactions?.map(r => ({
                emoji: r.emoji.name,
                count: r.count,
            })) || [],
            referencedMessage: msg.referenced_message
                ? {
                    id: msg.referenced_message.id,
                    author: msg.referenced_message.author?.username,
                    content: msg.referenced_message.content?.slice(0, 100),
                }
                : null,
            type: msg.type,
            pinned: msg.pinned,
        })),
    };

    writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
    logger.success(`JSON: ${filepath} (${editedCount} изменённых)`);
    return filepath;
}
