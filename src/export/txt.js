import { writeFileSync } from 'fs';
import { join } from 'path';
import logger from '../utils/logger.js';
import { formatDate, formatDateForFile } from '../utils/helpers.js';

export function exportToTxt(messages, outputDir, metadata = {}) {
    const filename = `messages_${formatDateForFile()}.txt`;
    const filepath = join(outputDir, filename);

    const editedCount = messages.filter(m => m.edited_timestamp).length;
    const lines = [];

    lines.push('═'.repeat(60));
    lines.push(`  Сервер:     ${metadata.guildName || 'Unknown'}`);
    lines.push(`  Канал:      #${metadata.channelName || 'Unknown'}`);
    lines.push(`  Дата:       ${new Date().toLocaleString('ru-RU')}`);
    lines.push(`  Сообщений:  ${messages.length}`);
    lines.push(`  Изменённых: ${editedCount}`);
    lines.push('═'.repeat(60));
    lines.push('');

    const sorted = [...messages].reverse();
    let currentDate = '';

    for (const msg of sorted) {
        const msgDate = new Date(msg.timestamp).toLocaleDateString('ru-RU');

        if (msgDate !== currentDate) {
            currentDate = msgDate;
            lines.push('');
            lines.push(`── ${currentDate} ${'─'.repeat(45 - currentDate.length)}`);
            lines.push('');
        }

        const time = formatDate(msg.timestamp);
        const author = msg.author.global_name || msg.author.username;
        const bot = msg.author.bot ? ' [BOT]' : '';
        const edited = msg.edited_timestamp ? ` [✏️ ред. ${formatDate(msg.edited_timestamp)}]` : '';

        if (msg.referenced_message) {
            const refAuthor = msg.referenced_message.author?.username || '?';
            const refContent = msg.referenced_message.content?.slice(0, 60) || '';
            lines.push(`  ↩ ответ на ${refAuthor}: ${refContent}`);
        }

        lines.push(`[${time}] ${author}${bot}: ${msg.content || ''}${edited}`);

        if (msg.attachments?.length > 0) {
            for (const att of msg.attachments) lines.push(`  📎 ${att.filename} (${att.url})`);
        }

        if (msg.embeds?.length > 0) {
            for (const embed of msg.embeds) {
                if (embed.title) lines.push(`  📋 ${embed.title}`);
                if (embed.description) lines.push(`     ${embed.description.slice(0, 120)}${embed.description.length > 120 ? '...' : ''}`);
                if (embed.url) lines.push(`     🔗 ${embed.url}`);
            }
        }

        if (msg.reactions?.length > 0) {
            lines.push(`  ${msg.reactions.map(r => `${r.emoji.name} ×${r.count}`).join('  ')}`);
        }
    }

    lines.push('');
    lines.push('═'.repeat(60));
    lines.push(`  ${messages.length} сообщений (${editedCount} изменённых)`);
    lines.push('═'.repeat(60));

    writeFileSync(filepath, lines.join('\n'), 'utf-8');
    logger.success(`TXT: ${filepath}`);
    return filepath;
}
