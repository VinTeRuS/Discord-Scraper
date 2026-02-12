import logger from '../utils/logger.js';
import { sleep } from '../utils/helpers.js';

class DiscordClient {
    constructor(token, options = {}) {
        this.token = token;
        this.delay = options.delayBetweenRequests ?? 500;
        this.maxRetries = options.maxRetries ?? 5;
        this.proxyUrl = options.proxy || null;
        this.excludeIds = options.excludeIds || [];
        this.requestCount = 0;
        this.lastRequestTime = 0;
        this._dispatcher = null;
    }

    get headers() {
        return {
            'Authorization': this.token,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'X-Super-Properties': Buffer.from(JSON.stringify({
                os: 'Linux',
                browser: 'Chrome',
                device: '',
                system_locale: 'en-US',
                browser_user_agent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
                browser_version: '120.0.0.0',
                os_version: '',
                referrer: '',
                referring_domain: '',
                referrer_current: '',
                referring_domain_current: '',
                release_channel: 'stable',
                client_build_number: 254573,
                client_event_source: null
            })).toString('base64')
        };
    }

    async _getDispatcher() {
        if (!this.proxyUrl) return undefined;
        if (this._dispatcher) return this._dispatcher;

        try {
            const undici = await import('undici');
            this._dispatcher = new undici.ProxyAgent(this.proxyUrl);
            return this._dispatcher;
        } catch {
            logger.warn('undici не найден, прокси не используется');
            this.proxyUrl = null;
            return undefined;
        }
    }

    async _fetchOptions(method, body) {
        const opts = {
            method,
            headers: this.headers,
        };

        if (body) opts.body = JSON.stringify(body);

        const dispatcher = await this._getDispatcher();
        if (dispatcher) opts.dispatcher = dispatcher;

        return opts;
    }

    async _throttle() {
        const elapsed = Date.now() - this.lastRequestTime;
        if (elapsed < this.delay) {
            await sleep(this.delay - elapsed);
        }
    }

    async get(url, retryCount = 0) {
        await this._throttle();
        this.lastRequestTime = Date.now();
        this.requestCount++;

        try {
            const opts = await this._fetchOptions('GET');
            const response = await fetch(url, opts);

            if (response.status === 429) {
                const data = await response.json();
                const retryAfter = (data.retry_after || 5) * 1000;
                if (retryCount >= this.maxRetries) throw new Error(`Rate limit exceeded after ${this.maxRetries} retries`);
                logger.warn(`Rate limited. Waiting ${(retryAfter / 1000).toFixed(1)}s (${retryCount + 1}/${this.maxRetries})`);
                await sleep(retryAfter);
                return this.get(url, retryCount + 1);
            }

            if (response.status === 401) throw new Error('Invalid token');
            if (response.status === 403) return null;
            if (response.status === 404) return null;

            if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP ${response.status}: ${text}`);
            }

            return await response.json();
        } catch (err) {
            if (err.message.includes('Invalid token') || err.message.includes('Rate limit exceeded')) throw err;
            if (retryCount < this.maxRetries) {
                logger.warn(`Request failed: ${err.message}. Retry in 3s...`);
                await sleep(3000);
                return this.get(url, retryCount + 1);
            }
            throw err;
        }
    }

    async post(url, body = {}, retryCount = 0) {
        await this._throttle();
        this.lastRequestTime = Date.now();
        this.requestCount++;

        try {
            const opts = await this._fetchOptions('POST', body);
            const response = await fetch(url, opts);

            if (response.status === 429) {
                const data = await response.json();
                const retryAfter = (data.retry_after || 5) * 1000;
                if (retryCount >= this.maxRetries) throw new Error(`Rate limit exceeded after ${this.maxRetries} retries`);
                logger.warn(`Rate limited. Waiting ${(retryAfter / 1000).toFixed(1)}s`);
                await sleep(retryAfter);
                return this.post(url, body, retryCount + 1);
            }

            if (response.status === 401) throw new Error('Invalid token');

            if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP ${response.status}: ${text}`);
            }

            return await response.json();
        } catch (err) {
            if (err.message.includes('Invalid token') || err.message.includes('Rate limit exceeded')) throw err;
            if (retryCount < this.maxRetries) {
                logger.warn(`Request failed: ${err.message}. Retry in 3s...`);
                await sleep(3000);
                return this.post(url, body, retryCount + 1);
            }
            throw err;
        }
    }

    async download(url, outputPath) {
        const { createWriteStream } = await import('fs');
        const { pipeline } = await import('stream/promises');
        await this._throttle();
        this.lastRequestTime = Date.now();

        try {
            const opts = await this._fetchOptions('GET');
            const response = await fetch(url, opts);
            if (!response.ok) return false;
            const fileStream = createWriteStream(outputPath);
            await pipeline(response.body, fileStream);
            return true;
        } catch {
            return false;
        }
    }

    async validateToken() {
        try {
            const { default: endpoints } = await import('./endpoints.js');
            return await this.get(endpoints.me());
        } catch {
            return null;
        }
    }
}

export default DiscordClient;
