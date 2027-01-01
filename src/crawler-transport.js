import { randomUUID } from 'node:crypto';
import { Transform } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import { CheerioCrawler, NonRetryableError, RequestQueue } from '@crawlee/cheerio';
import { ImpitHttpClient } from '@crawlee/impit-client';
import { assertPublic } from './fns.js';

const MAX_BYTES = 8 * 1024 * 1024;
const rateLimitError = message => Object.assign(new Error(message), { code: 'RATE_LIMITED' });

export function retryAfterMillis(value, now = Date.now()) {
    if (value == null || String(value).trim() === '') return null;
    const text = String(value).trim();
    const wait = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) * 1000 : Date.parse(text) - now;
    return Number.isFinite(wait) ? Math.max(0, wait) : null;
}

class BoundedHttpClient extends ImpitHttpClient {
    constructor() { super({ browser: 'chrome', http3: false, ignoreTlsErrors: false, vanillaFallback: false, followRedirects: false, maxRedirects: 0 }); }

    // Crawlee 3.18's Impit adapter omits signal forwarding. Keep native socket
    // cancellation and manual redirects rather than losing either boundary.
    async getResponse(request) {
        const client = this.getClient({ ...this.impitOptions, proxyUrl: request.proxyUrl, followRedirects: false });
        const response = await client.fetch(request.url, { method: request.method, headers: this.intoHeaders(request.headers), body: this.intoImpitBody(request.body), timeout: request.timeout?.request ?? 20000, signal: request.signal });
        return { response, redirectUrls: [] };
    }
    async stream(request, handleRedirect) {
        const result = await super.stream(request, handleRedirect);
        let received = 0;
        const bounded = new Transform({
            transform(chunk, _encoding, callback) {
                received += chunk.length;
                callback(received > MAX_BYTES ? new NonRetryableError('Response exceeds 8 MiB safety limit') : null, chunk);
            },
        });
        result.stream.on('error', error => bounded.destroy(error));
        bounded.on('error', () => result.stream.destroy());
        result.stream.pipe(bounded);
        return { ...result, stream: bounded };
    }
}

async function waitForTurn(promise, signal) {
    if (signal.aborted) throw new Error('Request cancelled');
    await new Promise((resolve, reject) => {
        const abort = () => reject(new Error('Request cancelled'));
        signal.addEventListener('abort', abort, { once: true });
        promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    });
}

export async function createCrawlerTransport({ input, proxyConfiguration, config, verifyUrl = assertPublic, pacingMillis = 1000, maxRateLimitWaitMillis = 195000 }) {
    const requestQueue = await RequestQueue.open(`http-${randomUUID()}`, config ? { config } : undefined);
    const pending = new Map();
    const origins = new Map();
    const readyAt = new Map();
    const stalled = new Map();
    const shutdown = new AbortController();
    let running;
    let closing = false;
    let fatal;
    let closed;

    const settle = (key, error, response) => {
        const operation = pending.get(key);
        if (!operation) return;
        pending.delete(key);
        operation.signal.removeEventListener('abort', operation.abort);
        if (error) operation.reject(error); else operation.resolve(response);
    };

    const crawler = new CheerioCrawler({
        requestQueue,
        keepAlive: true,
        maxConcurrency: input.maxConcurrency,
        maxRequestRetries: input.maxRequestRetries,
        maxSessionRotations: input.maxRequestRetries,
        useSessionPool: true,
        // Inspect 429 before parsing so the scheduler can respect Retry-After.
        // Its blocked session is retired below, preserving the original policy.
        sessionPoolOptions: { blockedStatusCodes: [401, 403], persistStateKey: 'HTTP_TRANSPORT_SESSION_POOL_V1', maxPoolSize: Math.max(1, input.maxConcurrency), sessionOptions: { maxErrorScore: 0.5 } },
        persistCookiesPerSession: false,
        ignoreSslErrors: false,
        proxyConfiguration,
        httpClient: new BoundedHttpClient(),
        navigationTimeoutSecs: 20,
        requestHandlerTimeoutSecs: 30,
        additionalMimeTypes: ['text/plain', 'application/octet-stream'],
        autoscaledPoolOptions: { maybeRunIntervalSecs: 0.1 },
        preNavigationHooks: [async ({ request }, options) => {
            const operation = pending.get(request.uniqueKey);
            if (!operation || operation.signal.aborted || closing) throw new NonRetryableError('Request cancelled');
            await verifyUrl(request.url);
            try { operation.onAttempt(); } catch (error) { throw new NonRetryableError(error.message); }
            options.followRedirect = false;
            options.throwHttpErrors = false;
            options.retry = { limit: 0 };
            options.signal = operation.signal;
            const url = new URL(request.url);
            if (url.pathname.endsWith('.json')) {
                // JSON fetches must not advertise a top-level document navigation.
                const referer = /\/products\//.test(url.pathname) ? url.href.replace(/\.json(?:\?.*)?$/, '') : `${url.origin}/`;
                options.headers = { ...options.headers, accept: 'application/json', 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors', 'sec-fetch-site': 'same-origin', referer };
            }
        }],
        postNavigationHooks: [async ({ request, response }) => {
            const operation=pending.get(request.uniqueKey);
            operation?.onStatus(response.statusCode);
            if(response.statusCode===429 && operation){
                operation.rateLimitedResponse={status:429,headers:response.headers,body:''};
                throw new NonRetryableError('HTTP 429; scheduling a cooldown and retiring the blocked session');
            }
        }],
        requestHandler: async ({ request, response, body }) => {
            settle(request.uniqueKey, null, { status: response.statusCode, headers: response.headers, body: body.toString('utf8') });
        },
        failedRequestHandler: async ({ request, session }, error) => {
            const rateLimitedResponse=pending.get(request.uniqueKey)?.rateLimitedResponse;
            if(rateLimitedResponse){session?.retire();settle(request.uniqueKey,null,rateLimitedResponse);return;}
            const status = request.errorMessages?.join(' ').match(/(?:received|status code|HTTP|response code)[ :]*(\d{3})/i)?.[1];
            settle(request.uniqueKey, new Error(error instanceof NonRetryableError ? error.message : (status ? `HTTP ${status} after crawler retries` : 'Crawler request failed after retries; inspect sanitized crawler logs')));
        },
    }, config);

    const navigate = (url, { signal, onAttempt, onStatus }) => {
        const key = randomUUID();
        const result = new Promise((resolve, reject) => {
            const abort = () => settle(key, new Error('Request cancelled'));
            pending.set(key, { resolve, reject, signal, onAttempt, onStatus, abort });
            signal.addEventListener('abort', abort, { once: true });
        });
        requestQueue.addRequest({ url, uniqueKey: key }).then(() => {
            if (!running) running = crawler.run().catch(error => {
                fatal = error;
                for (const id of pending.keys()) settle(id, error);
            });
        }).catch(error => settle(key, error));
        return result;
    };

    return {
        crawler,
        async get(url, options = {}) {
            const signal = options.signal ? AbortSignal.any([options.signal, shutdown.signal]) : shutdown.signal;
            if (closing || signal.aborted) throw new Error('Request cancelled');
            if (fatal) throw fatal;
            await verifyUrl(url);
            const origin = new URL(url).origin;
            const previous = origins.get(origin) ?? Promise.resolve();
            let release;
            const held = new Promise(resolve => { release = resolve; });
            const tail = previous.catch(() => {}).then(() => held);
            origins.set(origin, tail);
            let attempts = 0;
            let rateLimits = 0;
            let waited = 0;
            let lastStatus;
            try {
                await waitForTurn(previous, signal);
                for (;;) {
                    if (closing || signal.aborted) throw new Error('Request cancelled');
                    if ((stalled.get(origin) ?? 0) > Date.now()) throw rateLimitError('HTTP 429; origin is still cooling down after its retry budget was exhausted');
                    const wait = Math.max(0, (readyAt.get(origin) ?? 0) - Date.now());
                    if (rateLimits && wait > maxRateLimitWaitMillis - waited) {
                        stalled.set(origin, readyAt.get(origin));
                        throw rateLimitError('HTTP 429; Retry-After exceeds the 195-second cumulative wait budget. Retry the run later.');
                    }
                    if (wait) {
                        const started = Date.now();
                        try { await delay(wait, undefined, { signal }); }
                        finally {
                            const elapsed = Date.now() - started;
                            if (rateLimits) { waited += elapsed; options.onRateLimit?.({ waitMillis: elapsed }); }
                        }
                    }
                    const response = await navigate(url, {
                        signal,
                        onStatus: status => { lastStatus = status; },
                        onAttempt: () => {
                            if (attempts >= input.maxRequestRetries + 1) throw new Error(`HTTP ${lastStatus ?? 'request'} retry budget exhausted`);
                            options.onAttempt?.();
                            attempts++;
                        },
                    });
                    readyAt.set(origin, Date.now() + pacingMillis);
                    if (response.status !== 429) return response;
                    rateLimits++;
                    const retryWait = Math.max(pacingMillis, retryAfterMillis(response.headers['retry-after']) ?? Math.min(5000, 1000 * (2 ** (rateLimits - 1))));
                    readyAt.set(origin, Date.now() + retryWait);
                    options.onRateLimit?.({ response: true, retryAfterMillis: retryWait });
                    if (attempts >= input.maxRequestRetries + 1) {
                        stalled.set(origin, readyAt.get(origin));
                        throw rateLimitError(`HTTP 429 after ${attempts} attempts; retry budget exhausted`);
                    }
                }
            } catch (error) {
                if (signal.aborted) throw new Error('Request cancelled');
                throw error;
            } finally {
                release();
                tail.then(() => { if (origins.get(origin) === tail) origins.delete(origin); });
            }
        },
        close() {
            return closed ??= (async () => {
                closing = true;
                shutdown.abort();
                crawler.stop('HTTP transport finished; draining crawler.');
                for (const id of pending.keys()) settle(id, new Error('Request cancelled'));
                if (running) await running;
                await requestQueue.drop();
            })();
        },
    };
}
