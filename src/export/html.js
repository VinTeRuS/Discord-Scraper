import { writeFileSync } from 'fs';
import { join } from 'path';
import logger from '../utils/logger.js';
import { formatDateForFile } from '../utils/helpers.js';
import endpoints from '../api/endpoints.js';

export function exportToHtml(messages, outputDir, metadata = {}) {
    const filename = `messages_${formatDateForFile()}.html`;
    const filepath = join(outputDir, filename);

    const sorted = [...messages].reverse();
    const editedCount = messages.filter(m => m.edited_timestamp).length;

    const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(metadata.guildName || 'Discord')} — #${escHtml(metadata.channelName || 'channel')}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #313338;
      color: #dbdee1;
      font-family: 'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.375;
    }
    .header {
      background: #2b2d31;
      border-bottom: 1px solid #1e1f22;
      padding: 12px 16px;
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .header .hash { color: #80848e; font-size: 24px; }
    .header .channel-name { font-weight: 600; color: #f2f3f5; font-size: 16px; }
    .header .guild-name { color: #80848e; font-size: 12px; margin-left: auto; }
    .messages { max-width: 1200px; margin: 0 auto; padding: 16px; }
    .date-divider {
      display: flex; align-items: center; margin: 16px 0;
    }
    .date-divider::before, .date-divider::after {
      content: ''; flex: 1; height: 1px; background: #3f4147;
    }
    .date-divider span {
      padding: 0 8px; font-size: 12px; font-weight: 600; color: #80848e;
    }
    .message-group {
      display: flex; padding: 2px 16px; margin-top: 16px; border-radius: 4px;
    }
    .message-group:hover { background: #2e3035; }
    .message-group.edited { border-left: 3px solid #faa61a; }
    .avatar {
      width: 40px; height: 40px; border-radius: 50%; margin-right: 16px;
      flex-shrink: 0; background: #5865f2; display: flex; align-items: center;
      justify-content: center; color: #fff; font-weight: 600; font-size: 16px;
    }
    .avatar img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
    .content { flex: 1; min-width: 0; }
    .msg-header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 2px; }
    .author { font-weight: 600; color: #f2f3f5; font-size: 16px; cursor: pointer; }
    .author:hover { text-decoration: underline; }
    .bot-tag {
      background: #5865f2; color: #fff; font-size: 10px;
      padding: 1px 4px; border-radius: 3px; font-weight: 600;
    }
    .timestamp { color: #80848e; font-size: 12px; }
    .edited-tag {
      color: #faa61a; font-size: 11px; cursor: default;
    }
    .msg-content { color: #dbdee1; word-wrap: break-word; white-space: pre-wrap; }
    .msg-content a { color: #00a8fc; text-decoration: none; }
    .msg-content a:hover { text-decoration: underline; }
    .reply {
      display: flex; align-items: center; gap: 4px;
      font-size: 14px; color: #80848e; margin-bottom: 4px; padding-left: 56px;
    }
    .reply::before { content: '↩'; margin-right: 4px; }
    .reply-author { color: #dbdee1; font-weight: 600; }
    .attachments { margin-top: 4px; }
    .attachment {
      margin-top: 4px; border: 1px solid #3f4147;
      border-radius: 8px; overflow: hidden; max-width: 400px;
    }
    .attachment img { max-width: 100%; max-height: 300px; display: block; cursor: pointer; }
    .attachment-file {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px; background: #2b2d31;
    }
    .attachment-file a { color: #00a8fc; text-decoration: none; }
    .attachment-file a:hover { text-decoration: underline; }
    .embed {
      border-left: 4px solid #5865f2; border-radius: 4px;
      background: #2b2d31; padding: 8px 12px; margin-top: 4px; max-width: 500px;
    }
    .embed-title { font-weight: 600; color: #00a8fc; margin-bottom: 4px; }
    .embed-desc { font-size: 14px; color: #dbdee1; }
    .reactions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .reaction {
      background: #2b2d31; border: 1px solid #3f4147; border-radius: 8px;
      padding: 2px 6px; font-size: 14px; display: flex; align-items: center; gap: 4px;
    }
    .reaction-count { color: #80848e; font-size: 12px; }
    .stats {
      text-align: center; color: #80848e; font-size: 12px;
      padding: 24px; border-top: 1px solid #3f4147; margin-top: 24px;
    }
  </style>
</head>
<body>
  <div class="header">
    <span class="hash">#</span>
    <span class="channel-name">${escHtml(metadata.channelName || 'channel')}</span>
    <span class="guild-name">${escHtml(metadata.guildName || 'Server')}</span>
  </div>
  <div class="messages">
    ${renderMessages(sorted)}
  </div>
  <div class="stats">
    ${messages.length} сообщений (${editedCount} изменённых) • ${new Date().toLocaleString('ru-RU')}
  </div>
</body>
</html>`;

    writeFileSync(filepath, html, 'utf-8');
    logger.success(`HTML: ${filepath}`);
    return filepath;
}

function renderMessages(messages) {
    const parts = [];
    let currentDate = '';

    for (const msg of messages) {
        const msgDate = new Date(msg.timestamp).toLocaleDateString('ru-RU', {
            year: 'numeric', month: 'long', day: 'numeric',
        });

        if (msgDate !== currentDate) {
            currentDate = msgDate;
            parts.push(`<div class="date-divider"><span>${escHtml(currentDate)}</span></div>`);
        }

        if (msg.referenced_message) {
            const refAuthor = msg.referenced_message.author?.username || '?';
            const refContent = escHtml((msg.referenced_message.content || '').slice(0, 80));
            parts.push(`<div class="reply"><span class="reply-author">${escHtml(refAuthor)}</span> ${refContent}</div>`);
        }

        const author = msg.author;
        const avatarUrl = author.avatar ? endpoints.avatar(author.id, author.avatar, 64) : null;
        const initial = (author.username || '?')[0].toUpperCase();
        const avatarHtml = avatarUrl
            ? `<div class="avatar"><img src="${escHtml(avatarUrl)}" alt="" loading="lazy"></div>`
            : `<div class="avatar">${initial}</div>`;

        const time = new Date(msg.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        const displayName = escHtml(author.global_name || author.username);
        const botTag = author.bot ? '<span class="bot-tag">BOT</span>' : '';
        const isEdited = !!msg.edited_timestamp;
        const editedTag = isEdited
            ? `<span class="edited-tag" title="Изменено: ${escHtml(new Date(msg.edited_timestamp).toLocaleString('ru-RU'))}">(ред.)</span>`
            : '';
        const editedClass = isEdited ? ' edited' : '';

        const content = formatContent(msg.content || '');
        const attachmentsHtml = renderAttachments(msg.attachments || []);
        const embedsHtml = renderEmbeds(msg.embeds || []);
        const reactionsHtml = renderReactions(msg.reactions || []);

        parts.push(`
    <div class="message-group${editedClass}">
      ${avatarHtml}
      <div class="content">
        <div class="msg-header">
          <span class="author">${displayName}</span>
          ${botTag}
          <span class="timestamp">${time}</span>
          ${editedTag}
        </div>
        <div class="msg-content">${content}</div>
        ${attachmentsHtml}
        ${embedsHtml}
        ${reactionsHtml}
      </div>
    </div>`);
    }

    return parts.join('\n');
}

function renderAttachments(attachments) {
    if (!attachments.length) return '';
    const parts = attachments.map(att => {
        const isImage = /\.(png|jpg|jpeg|gif|webp)$/i.test(att.filename);
        if (isImage) {
            return `<div class="attachment"><a href="${escHtml(att.url)}" target="_blank"><img src="${escHtml(att.url)}" alt="${escHtml(att.filename)}" loading="lazy"></a></div>`;
        }
        return `<div class="attachment"><div class="attachment-file">📎 <a href="${escHtml(att.url)}" target="_blank">${escHtml(att.filename)}</a></div></div>`;
    });
    return `<div class="attachments">${parts.join('')}</div>`;
}

function renderEmbeds(embeds) {
    if (!embeds.length) return '';
    return embeds.map(e => {
        const color = e.color ? `#${e.color.toString(16).padStart(6, '0')}` : '#5865f2';
        const title = e.title ? `<div class="embed-title">${escHtml(e.title)}</div>` : '';
        const desc = e.description ? `<div class="embed-desc">${escHtml(e.description.slice(0, 300))}</div>` : '';
        return `<div class="embed" style="border-left-color: ${color}">${title}${desc}</div>`;
    }).join('');
}

function renderReactions(reactions) {
    if (!reactions.length) return '';
    return `<div class="reactions">${reactions.map(r =>
        `<span class="reaction">${r.emoji.name} <span class="reaction-count">${r.count}</span></span>`
    ).join('')}</div>`;
}

function formatContent(text) {
    let safe = escHtml(text);
    safe = safe.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank">$1</a>');
    safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/\*(.+?)\*/g, '<em>$1</em>');
    safe = safe.replace(/```(.+?)```/gs, '<code style="display:block;background:#1e1f22;padding:8px;border-radius:4px;margin:4px 0">$1</code>');
    safe = safe.replace(/`(.+?)`/g, '<code style="background:#1e1f22;padding:2px 4px;border-radius:3px">$1</code>');
    return safe;
}

function escHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
