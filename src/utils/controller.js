import { EventEmitter } from 'events';
import logger from './logger.js';

class ScrapeController extends EventEmitter {
    constructor() {
        super();
        this.paused = false;
        this.stopped = false;
        this._listening = false;
        this._onKeypress = null;
    }

    start() {
        if (this._listening) return;
        this.paused = false;
        this.stopped = false;
        this._listening = true;

        if (process.stdin.isTTY) {
            process.stdin.setRawMode(true);
            process.stdin.resume();

            this._onKeypress = (data) => {
                const key = data.toString();

                if (key === 'p' || key === 'P') {
                    if (!this.paused) {
                        this.paused = true;
                        logger.warn('Пауза. Нажмите R — продолжить, Q — остановить');
                        this.emit('pause');
                    }
                }

                if (key === 'r' || key === 'R') {
                    if (this.paused) {
                        this.paused = false;
                        logger.info('Продолжение...');
                        this.emit('resume');
                    }
                }

                if (key === 'q' || key === 'Q' || key === '\x03') {
                    this.stopped = true;
                    this.paused = false;
                    logger.warn('Остановка скачивания...');
                    this.emit('stop');
                }
            };

            process.stdin.on('data', this._onKeypress);
        }
    }

    stop() {
        this._listening = false;
        if (this._onKeypress && process.stdin.isTTY) {
            process.stdin.removeListener('data', this._onKeypress);
            process.stdin.setRawMode(false);
            process.stdin.pause();
            this._onKeypress = null;
        }
    }

    async waitWhilePaused() {
        while (this.paused && !this.stopped) {
            await new Promise(r => setTimeout(r, 200));
        }
    }
}

const controller = new ScrapeController();
export default controller;
