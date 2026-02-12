import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';

import { fetchGuilds, fetchChannels, fetchDMChannels } from './scraper/channels.js';
import { fetchAllMessages, fetchFromMultipleChannels } from './scraper/messages.js';
import { downloadMedia } from './scraper/media.js';
import { joinMultipleServers, extractInviteCode, getInviteInfo } from './scraper/invites.js';
import { exportToJson } from './export/json.js';
import { exportToTxt } from './export/txt.js';
import { exportToHtml } from './export/html.js';
import logger from './utils/logger.js';
import { buildOutputPath, sleep } from './utils/helpers.js';

export async function startCLI(client, config, user) {
    logger.banner('Discord Scraper');
    logger.info(`Авторизован: ${chalk.cyanBright(user.global_name || user.username)}${chalk.gray('#' + (user.discriminator || '0'))}`);
    logger.divider();

    while (true) {
        const { action } = await inquirer.prompt([{
            type: 'list',
            name: 'action',
            message: 'Действие:',
            choices: [
                { name: 'Быстрый скрейп (все каналы сервера)', value: 'quick' },
                { name: 'Скачать с сервера (выбор каналов)', value: 'guild' },
                { name: 'Скачать ВСЕ серверы', value: 'all' },
                { name: 'Скачать ЛС', value: 'dm' },
                new inquirer.Separator(),
                { name: 'Авто-скрейп (ссылки-приглашения)', value: 'auto' },
                { name: 'Вступить на серверы', value: 'join' },
                new inquirer.Separator(),
                { name: 'Настройки', value: 'settings' },
                { name: 'Выход', value: 'exit' },
            ],
        }]);

        switch (action) {
            case 'quick': await handleQuickScrape(client, config); break;
            case 'guild': await handleGuildScrape(client, config); break;
            case 'all': await handleAllServersScrape(client, config); break;
            case 'dm': await handleDMScrape(client, config); break;
            case 'auto': await handleAutoScrape(client, config); break;
            case 'join': await handleJoinServers(client); break;
            case 'settings': await handleSettings(config); break;
            case 'exit': process.exit(0);
        }

        console.log('');
    }
}

export async function runAutoMode(client, config, links, format, withMedia) {
    logger.banner('Авто-скрейп');
    logger.info(`Серверов для обработки: ${links.length}`);

    const outputBase = config.export?.directory || './output';
    let totalServers = 0;
    let totalMessages = 0;

    for (let i = 0; i < links.length; i++) {
        const link = links[i];
        logger.divider();
        logger.info(`[${i + 1}/${links.length}] ${link}`);

        const code = extractInviteCode(link);
        if (!code) { logger.error(`Невалидная ссылка: ${link}`); continue; }

        const info = await getInviteInfo(client, code);
        if (!info) { logger.error(`Не найдено: ${code}`); continue; }

        logger.info(`Сервер: ${chalk.cyanBright(info.guildName)} (${info.memberCount} участников)`);

        const joinResults = await joinMultipleServers(client, [link]);
        if (!joinResults[0].success) { logger.error(`Ошибка: ${joinResults[0].error}`); continue; }

        await sleep(2000);

        const guildId = info.guildId || joinResults[0].guildId;
        if (!guildId) { logger.error('ID сервера не определен'); continue; }

        const result = await scrapeGuild(client, config, guildId, info.guildName, outputBase, format, withMedia);
        totalMessages += result.totalMessages;
        totalServers++;

        if (i < links.length - 1) await sleep(5000);
    }

    logger.divider();
    logger.success(`Завершено. Серверов: ${totalServers}/${links.length} | Сообщений: ${totalMessages}`);
}

async function handleQuickScrape(client, config) {
    const guilds = await loadGuilds(client);
    if (!guilds) return;

    const guildId = await selectGuild(guilds);
    const guild = guilds.find(g => g.id === guildId);
    const { format } = await promptFormat(config);

    logger.divider();
    logger.info(`Скачиваю все каналы: ${chalk.cyanBright(guild.name)}`);

    const outputBase = config.export?.directory || './output';
    const result = await scrapeGuild(client, config, guildId, guild.name, outputBase, format, false);

    logger.divider();
    logger.success(`Готово. ${result.totalMessages} сообщений из ${result.channelCount} каналов`);
}

async function handleGuildScrape(client, config) {
    const guilds = await loadGuilds(client);
    if (!guilds) return;

    const guildId = await selectGuild(guilds);
    const guild = guilds.find(g => g.id === guildId);

    const spinner = ora('Загрузка каналов...').start();
    const { all: channels, grouped } = await fetchChannels(client, guildId);
    spinner.stop();

    if (channels.length === 0) { logger.warn('Каналов не найдено'); return; }

    const channelChoices = [];
    for (const group of grouped) {
        if (group.category) channelChoices.push(new inquirer.Separator(`-- ${group.category.name} --`));
        for (const ch of group.channels) channelChoices.push({ name: `#${ch.name}`, value: ch.id });
    }

    let channelIds = [];

    while (channelIds.length === 0) {
        const result = await inquirer.prompt([{
            type: 'checkbox',
            name: 'channelIds',
            message: 'Каналы (пробел — выбрать, enter — ОК):',
            choices: [
                { name: chalk.yellowBright('Все каналы'), value: '__ALL__' },
                new inquirer.Separator(),
                ...channelChoices,
            ],
            pageSize: 20,
        }]);

        channelIds = result.channelIds;

        if (channelIds.length === 0) {
            logger.warn('Выберите хотя бы один канал');
        }
    }

    const selectedChannels = channelIds.includes('__ALL__') ? channels : channels.filter(ch => channelIds.includes(ch.id));
    const options = await promptScrapeOptions(config);

    logger.divider();
    logger.info(`Скачивание: ${selectedChannels.length} каналов`);

    const results = await fetchFromMultipleChannels(client, selectedChannels, { maxTotal: options.maxMessages, excludeIds: config.excludeIds || [] });
    const outputBase = config.export?.directory || './output';

    for (const [, data] of results) {
        if (data.messages.length === 0) continue;
        const outputDir = buildOutputPath(outputBase, guild.name, data.channel.name);
        const metadata = { guildName: guild.name, channelName: data.channel.name, channelId: data.channel.id };
        exportByFormat(data.messages, outputDir, metadata, options.format);
        if (options.downloadMedia) await downloadMedia(client, data.messages, outputDir, config.media || {});
    }

    const total = [...results.values()].reduce((sum, d) => sum + d.messages.length, 0);
    logger.divider();
    logger.success(`Готово. ${total} сообщений из ${selectedChannels.length} каналов`);
}

async function handleAllServersScrape(client, config) {
    const guilds = await loadGuilds(client);
    if (!guilds) return;

    logger.info(`Серверов для скачивания: ${guilds.length}`);

    const { confirm } = await inquirer.prompt([{
        type: 'confirm',
        name: 'confirm',
        message: `Скачать все ${guilds.length} серверов?`,
        default: false,
    }]);

    if (!confirm) return;

    const { format } = await promptFormat(config);
    const outputBase = config.export?.directory || './output';
    let grandTotal = 0;

    for (let i = 0; i < guilds.length; i++) {
        const guild = guilds[i];
        logger.divider();
        logger.info(`[${i + 1}/${guilds.length}] ${guild.name}`);

        const result = await scrapeGuild(client, config, guild.id, guild.name, outputBase, format, false);
        grandTotal += result.totalMessages;

        if (i < guilds.length - 1) await sleep(3000);
    }

    logger.divider();
    logger.success(`Все серверы скачаны. Серверов: ${guilds.length} | Сообщений: ${grandTotal}`);
}

async function handleDMScrape(client, config) {
    const spinner = ora('Загрузка ЛС...').start();
    const dmChannels = await fetchDMChannels(client);
    spinner.stop();

    if (dmChannels.length === 0) { logger.warn('ЛС не найдены'); return; }

    const { mode } = await inquirer.prompt([{
        type: 'list',
        name: 'mode',
        message: 'Что скачать?',
        choices: [
            { name: 'Одну переписку', value: 'one' },
            { name: 'Все ЛС', value: 'all' },
        ],
    }]);

    const { format } = await promptFormat(config);
    const outputBase = config.export?.directory || './output';

    if (mode === 'all') {
        let total = 0;
        for (let i = 0; i < dmChannels.length; i++) {
            const dm = dmChannels[i];
            logger.info(`[${i + 1}/${dmChannels.length}] ${dm.displayName || 'Unknown'}`);

            const messages = await fetchAllMessages(client, dm.id, { excludeIds: config.excludeIds || [] });
            if (messages.length === 0) continue;

            const outputDir = buildOutputPath(outputBase, 'DM', dm.displayName || dm.id);
            const metadata = { guildName: 'DM', channelName: dm.displayName || 'DM', channelId: dm.id };
            exportByFormat(messages, outputDir, metadata, format);
            total += messages.length;

            if (i < dmChannels.length - 1) await sleep(1000);
        }
        logger.success(`Готово. ${total} сообщений из ${dmChannels.length} ЛС`);
    } else {
        const { channelId } = await inquirer.prompt([{
            type: 'list',
            name: 'channelId',
            message: 'Переписка:',
            choices: dmChannels.map(ch => ({
                name: `${ch.displayName || 'Unknown'} ${chalk.gray(`(${ch.id})`)}`,
                value: ch.id,
            })),
            pageSize: 15,
        }]);

        const dm = dmChannels.find(ch => ch.id === channelId);
        const messages = await fetchAllMessages(client, channelId, { excludeIds: config.excludeIds || [] });

        if (messages.length === 0) { logger.warn('Сообщений нет'); return; }

        const outputDir = buildOutputPath(outputBase, 'DM', dm.displayName || channelId);
        const metadata = { guildName: 'DM', channelName: dm.displayName || 'DM', channelId };
        exportByFormat(messages, outputDir, metadata, format);

        logger.success(`Готово. ${messages.length} сообщений`);
    }
}

async function handleAutoScrape(client, config) {
    logger.info('Вставляйте ссылки по одной. Пустой Enter — завершить ввод.');
    console.log('');

    const links = await promptLinks();
    if (links.length === 0) { logger.warn('Нет ссылок'); return; }

    logger.info(`Ссылок: ${links.length}`);

    const { format } = await promptFormat(config);
    const { withMedia } = await inquirer.prompt([{
        type: 'confirm', name: 'withMedia', message: 'Скачать медиа?', default: false,
    }]);

    await runAutoMode(client, config, links, format, withMedia);
}

async function handleJoinServers(client) {
    logger.info('Вставляйте ссылки по одной. Пустой Enter — завершить.');
    console.log('');

    const links = await promptLinks();
    if (links.length === 0) { logger.warn('Нет ссылок'); return; }

    const results = await joinMultipleServers(client, links);

    logger.divider();
    const ok = results.filter(r => r.success).length;
    logger.success(`Вступил: ${ok}/${results.length}`);
}

async function handleSettings(config) {
    logger.divider();
    logger.info('Текущие настройки:');
    console.log(chalk.gray(JSON.stringify(config, null, 2)));
    logger.info('Для изменения: config.json');
}

async function loadGuilds(client) {
    const spinner = ora('Загрузка серверов...').start();
    const guilds = await fetchGuilds(client);
    spinner.stop();
    if (guilds.length === 0) { logger.warn('Серверов не найдено'); return null; }
    return guilds;
}

async function selectGuild(guilds) {
    const { guildId } = await inquirer.prompt([{
        type: 'list',
        name: 'guildId',
        message: 'Сервер:',
        choices: guilds.map(g => ({
            name: `${g.name} ${chalk.gray(`(${g.id})`)}`,
            value: g.id,
        })),
        pageSize: 15,
    }]);
    return guildId;
}

async function scrapeGuild(client, config, guildId, guildName, outputBase, format, withMedia) {
    const { all: channels } = await fetchChannels(client, guildId);

    if (channels.length === 0) {
        logger.warn('Нет доступных каналов');
        return { totalMessages: 0, channelCount: 0 };
    }

    logger.info(`Каналов: ${channels.length}`);

    const results = await fetchFromMultipleChannels(client, channels, {
        maxTotal: config.messages?.maxTotal || null,
        excludeIds: config.excludeIds || [],
    });

    let totalMessages = 0;

    for (const [, data] of results) {
        if (data.messages.length === 0) continue;
        const outputDir = buildOutputPath(outputBase, guildName, data.channel.name);
        const metadata = { guildName, channelName: data.channel.name, channelId: data.channel.id };
        exportByFormat(data.messages, outputDir, metadata, format);
        if (withMedia) await downloadMedia(client, data.messages, outputDir, config.media || {});
        totalMessages += data.messages.length;
    }

    logger.success(`${guildName}: ${totalMessages} сообщений`);
    return { totalMessages, channelCount: channels.length };
}

async function promptFormat(config) {
    return inquirer.prompt([{
        type: 'list',
        name: 'format',
        message: 'Формат:',
        choices: [
            { name: 'JSON', value: 'json' },
            { name: 'TXT', value: 'txt' },
            { name: 'HTML', value: 'html' },
            { name: 'Все форматы', value: 'all' },
        ],
        default: config.export?.format || 'json',
    }]);
}

async function promptScrapeOptions(config) {
    const { format } = await promptFormat(config);

    const { maxInput } = await inquirer.prompt([{
        type: 'input',
        name: 'maxInput',
        message: 'Максимум сообщений (Enter = все):',
    }]);

    const maxMessages = maxInput.trim() === '' ? null : parseInt(maxInput, 10) || null;

    const { downloadMedia } = await inquirer.prompt([{
        type: 'confirm', name: 'downloadMedia', message: 'Скачать медиа?', default: false,
    }]);

    return { format, maxMessages, downloadMedia };
}

async function promptLinks() {
    const links = [];
    let count = 1;

    while (true) {
        const { link } = await inquirer.prompt([{
            type: 'input',
            name: 'link',
            message: `Ссылка #${count} (Enter — готово):`,
        }]);

        const trimmed = link.trim();
        if (!trimmed) break;
        links.push(trimmed);
        count++;
    }

    return links;
}

function exportByFormat(messages, outputDir, metadata, format) {
    const fns = { json: exportToJson, txt: exportToTxt, html: exportToHtml };
    if (format === 'all') {
        Object.values(fns).forEach(fn => fn(messages, outputDir, metadata));
    } else {
        fns[format]?.(messages, outputDir, metadata);
    }
}
