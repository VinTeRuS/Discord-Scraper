import 'dotenv/config';
import { existsSync, readFileSync, copyFileSync } from 'fs';
import { resolve } from 'path';
import chalk from 'chalk';
import ora from 'ora';

import DiscordClient from './src/api/client.js';
import { startCLI, runAutoMode } from './src/cli.js';
import logger from './src/utils/logger.js';

const CONFIG_PATH = resolve('config.json');
const CONFIG_EXAMPLE_PATH = resolve('config.example.json');

let config = {};

if (existsSync(CONFIG_PATH)) {
    try {
        config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
    } catch (err) {
        logger.warn(`Ошибка чтения config.json: ${err.message}`);
    }
} else if (existsSync(CONFIG_EXAMPLE_PATH)) {
    copyFileSync(CONFIG_EXAMPLE_PATH, CONFIG_PATH);
    config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
    logger.info('Создан config.json из config.example.json');
}

const token = process.env.DISCORD_TOKEN;

if (!token || token === 'your_token_here') {
    console.log('');
    logger.error('Discord токен не найден!');
    console.log('');
    console.log(chalk.yellowBright('  Как получить токен:'));
    console.log(chalk.gray('  1. Discord в браузере -> DevTools (F12) -> Network'));
    console.log(chalk.gray('  2. Отправьте сообщение -> скопируйте заголовок "authorization"'));
    console.log('');
    console.log(chalk.yellowBright('  Установка:'));
    console.log(chalk.gray('  cp .env.example .env && nano .env'));
    console.log('');
    process.exit(1);
}

const proxy = process.env.PROXY || null;
const excludeIds = process.env.EXCLUDE_IDS
    ? process.env.EXCLUDE_IDS.split(',').map(id => id.trim()).filter(Boolean)
    : [];

if (proxy) logger.info(`Прокси: ${proxy}`);
if (excludeIds.length > 0) logger.info(`Исключены ID: ${excludeIds.join(', ')}`);

config.excludeIds = excludeIds;

const client = new DiscordClient(token, {
    delayBetweenRequests: config.delay?.betweenRequests || 500,
    maxRetries: 5,
    proxy,
    excludeIds,
});

const args = process.argv.slice(2);

async function main() {
    console.log('');
    const spinner = ora('Проверка токена...').start();
    const user = await client.validateToken();

    if (!user) {
        spinner.fail('Невалидный токен');
        process.exit(1);
    }

    spinner.succeed(`Авторизация: ${chalk.cyanBright(user.global_name || user.username)}`);
    console.log('');

    if (args.length > 0 && args[0] === '--auto') {
        const links = args.slice(1).filter(a => !a.startsWith('--'));
        const format = args.includes('--html') ? 'html' : args.includes('--txt') ? 'txt' : args.includes('--all') ? 'all' : 'json';
        const withMedia = args.includes('--media');

        if (links.length === 0) {
            logger.error('Использование: node index.js --auto <link1> <link2> [--html|--txt|--all] [--media]');
            process.exit(1);
        }

        await runAutoMode(client, config, links, format, withMedia);
    } else {
        await startCLI(client, config, user);
    }
}

main().catch(err => {
    logger.error(`Ошибка: ${err.message}`);
    process.exit(1);
});
