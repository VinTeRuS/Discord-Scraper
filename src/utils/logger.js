import chalk from 'chalk';

const timestamp = () => {
    const now = new Date();
    return chalk.gray(`[${now.toLocaleTimeString()}]`);
};

const logger = {
    info: (...args) => console.log(timestamp(), chalk.blueBright('ℹ'), ...args),
    success: (...args) => console.log(timestamp(), chalk.greenBright('✔'), ...args),
    warn: (...args) => console.log(timestamp(), chalk.yellowBright('⚠'), ...args),
    error: (...args) => console.log(timestamp(), chalk.redBright('✖'), ...args),
    debug: (...args) => {
        if (process.env.DEBUG === 'true') {
            console.log(timestamp(), chalk.magentaBright('⚙'), ...args);
        }
    },
    divider: () => console.log(chalk.gray('─'.repeat(50))),
    banner: (text) => {
        console.log('');
        console.log(chalk.gray('╔' + '═'.repeat(48) + '╗'));
        console.log(chalk.gray('║') + chalk.cyanBright.bold(text.padStart(24 + text.length / 2).padEnd(48)) + chalk.gray('║'));
        console.log(chalk.gray('╚' + '═'.repeat(48) + '╝'));
        console.log('');
    },
    progress: (current, total, label = '') => {
        const pct = Math.round((current / total) * 100);
        const filled = Math.round(pct / 5);
        const bar = chalk.greenBright('█'.repeat(filled)) + chalk.gray('░'.repeat(20 - filled));
        process.stdout.write(`\r  ${bar} ${chalk.white(`${pct}%`)} ${chalk.gray(`(${current}/${total})`)} ${chalk.cyan(label)}`);
        if (current === total) console.log('');
    }
};

export default logger;
