import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Configuration, ProxyConfiguration, log } from '@crawlee/cheerio';
import { createCrawlerTransport, retryAfterMillis } from '../src/crawler-transport.js';

test('real CheerioCrawler rotates blocked sessions, preserves healthy sessions and counts every navigation', async (t) => {
    log.setLevel(log.LEVELS.ERROR);
    let calls = 0;
    const server = http.createServer((request, response) => {
        assert.equal(request.headers.accept, 'application/json');
        assert.equal(request.httpVersion, '1.1');
        calls++;
        response.writeHead(calls === 1 ? 403 : 200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ product: { id: 1 }, calls }));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
    const config = new Configuration({ persistStorage: false, purgeOnStart: false });
    const sessions = [];
    const proxyConfiguration = new ProxyConfiguration({ proxyUrls: ['http://127.0.0.1:8080'] });
    proxyConfiguration.newProxyInfo = async (id) => { sessions.push(id); return undefined; };
    // Test-only DNS validation seam. Runtime never accepts this override via input.
    const transport = await createCrawlerTransport({ input: { maxConcurrency: 1, maxRequestRetries: 2 }, proxyConfiguration, config, verifyUrl: async (url) => new URL(url) });
    let attempts = 0;
    try {
        const url = `http://127.0.0.1:${server.address().port}/product.json`;
        const first = await transport.get(url, { onAttempt: () => { attempts++; } });
        assert.equal(first.status, 200); assert.equal(JSON.parse(first.body).calls, 2);
        await transport.get(`${url}?again=1`, { onAttempt: () => { attempts++; } });
        assert.equal(attempts, 3); assert.equal(calls, 3);
        assert(sessions[0]); assert.notEqual(sessions[0], sessions[1]); assert.equal(sessions[1], sessions[2]);
    } finally { await transport.close(); }
});

test('real crawler obeys the attempt budget and aborts active requests', async (t) => {
    const server = http.createServer((request, response) => {
        if (request.url.includes('slow')) return;
        response.writeHead(403, { 'content-type': 'application/json' }); response.end('{}');
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
    const config = new Configuration({ persistStorage: false, purgeOnStart: false });
    const transport = await createCrawlerTransport({ input: { maxConcurrency: 1, maxRequestRetries: 3 }, config, verifyUrl: async (url) => new URL(url) });
    let attempts = 0;
    try {
        const root = `http://127.0.0.1:${server.address().port}`;
        await assert.rejects(transport.get(`${root}/blocked`, { onAttempt: () => { if (attempts >= 2) throw new Error('Request budget exhausted'); attempts++; } }), /budget/);
        assert.equal(attempts, 2);
        const controller = new AbortController();
        const started = Date.now();
        const pending = transport.get(`${root}/slow`, { signal: controller.signal, onAttempt: () => setTimeout(() => controller.abort(), 25) });
        await assert.rejects(pending, /cancelled/);
        assert(Date.now() - started < 3000);
    } finally { await transport.close(); }
});

test('crawler leaves redirects for validation and bounds streamed response bodies', async (t) => {
    let calls = 0;
    const server = http.createServer((request, response) => {
        calls++;
        if (request.url === '/redirect') {
            response.writeHead(302, { location: '/must-not-follow', 'content-type': 'text/html' }); response.end();
        } else {
            response.writeHead(200, { 'content-type': 'application/octet-stream' }); response.end(Buffer.alloc(9 * 1024 * 1024));
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
    const config = new Configuration({ persistStorage: false, purgeOnStart: false });
    const transport = await createCrawlerTransport({ input: { maxConcurrency: 1, maxRequestRetries: 1 }, config, verifyUrl: async (url) => new URL(url) });
    try {
        const root = `http://127.0.0.1:${server.address().port}`;
        assert.equal((await transport.get(`${root}/redirect`)).status, 302); assert.equal(calls, 1);
        await assert.rejects(transport.get(`${root}/oversized`), /8 MiB/); assert.equal(calls, 2);
    } finally { await transport.close(); }
});

test('startup cancellation during URL validation cannot enqueue new work', async () => {
    const controller = new AbortController();
    let release;
    const validating = new Promise((resolve) => { release = resolve; });
    const config = new Configuration({ persistStorage: false, purgeOnStart: false });
    const transport = await createCrawlerTransport({ input: { maxConcurrency: 1, maxRequestRetries: 1 }, config, verifyUrl: async () => validating });
    try {
        const pending = transport.get('https://store.example/', { signal: controller.signal, onAttempt: () => assert.fail('Cancelled startup made a request') });
        controller.abort(); release();
        await assert.rejects(pending, /cancelled/);
    } finally { await transport.close(); }
});

test('rate-limited crawler retries respect Retry-After without losing session handling', async (t) => {
    let calls = 0; const times = [];
    const server = http.createServer((_request, response) => {
        times.push(Date.now()); calls++;
        response.writeHead(calls === 1 ? 429 : 200, { 'content-type':'application/json', 'retry-after':'1' }); response.end('{}');
    });
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
    const config = new Configuration({persistStorage:false,purgeOnStart:false});
    const transport = await createCrawlerTransport({input:{maxConcurrency:1,maxRequestRetries:1},config,verifyUrl:async url=>new URL(url)});
    try {
        const r = await transport.get(`http://127.0.0.1:${server.address().port}/product.json`);
        assert.equal(r.status,200);assert.equal(calls,2);assert(times[1]-times[0]>=1000);
    } finally { await transport.close(); }
});

test('long Retry-After fails visibly instead of retrying early', async (t) => {
    let calls = 0;
    const server = http.createServer((_request,response)=>{calls++;response.writeHead(429,{'content-type':'application/json','retry-after':'300'});response.end('{}');});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
    const config=new Configuration({persistStorage:false,purgeOnStart:false});
    const transport=await createCrawlerTransport({input:{maxConcurrency:1,maxRequestRetries:3},config,verifyUrl:async url=>new URL(url)});
    try { await assert.rejects(transport.get(`http://127.0.0.1:${server.address().port}/product.json`),/Retry-After/);assert.equal(calls,1); }
    finally {await transport.close();}
});

test('Retry-After accepts delta seconds and HTTP dates without shortening the cooldown', () => {
    assert.equal(retryAfterMillis('60'),60000);
    assert.equal(retryAfterMillis('1.5'),1500);
    assert.equal(retryAfterMillis('Fri, 01 Jan 2027 12:01:00 GMT',Date.parse('2027-01-01T12:00:00Z')),60000);
    assert.equal(retryAfterMillis('yesterday'),null);
    assert.equal(retryAfterMillis(''),null);
});

test('rate-limit retry retires the blocked proxy session and aborts cooldown without a second request', async (t) => {
    let calls=0;const sessions=[];let controller;
    const server=http.createServer((_request,response)=>{
        calls++;response.writeHead(calls===1?429:200,{'content-type':'application/json','retry-after':'1'});response.end('{}');
        if(controller)setTimeout(()=>controller.abort(),100);
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
    const config=new Configuration({persistStorage:false,purgeOnStart:false});
    const proxyConfiguration=new ProxyConfiguration({proxyUrls:['http://127.0.0.1:8080']});
    proxyConfiguration.newProxyInfo=async id=>{sessions.push(id);return undefined;};
    const transport=await createCrawlerTransport({input:{maxConcurrency:1,maxRequestRetries:2},proxyConfiguration,config,verifyUrl:async url=>new URL(url),pacingMillis:0});
    try{
        const url=`http://127.0.0.1:${server.address().port}/product.json`;
        let waits=0;const r=await transport.get(url,{onRateLimit:e=>{waits+=e.waitMillis??0;}});
        assert.equal(r.status,200);assert.equal(calls,2);assert.notEqual(sessions[0],sessions[1]);assert(waits>=1000);
        calls=0;controller=new AbortController();
        const start=Date.now();await assert.rejects(transport.get(url,{signal:controller.signal}),/cancelled/);
        assert.equal(calls,1);assert(Date.now()-start<2000);
    }finally{await transport.close();}
});

test('native HTTP client actually forwards through the configured custom proxy', async (t) => {
    let targetCalls=0;let proxyCalls=0;
    const target=http.createServer((_request,response)=>{targetCalls++;response.writeHead(200,{'content-type':'application/json'});response.end('{}');});
    await new Promise(resolve=>target.listen(0,'127.0.0.1',resolve));
    const proxy=http.createServer((request,response)=>{
        proxyCalls++;
        const upstream=http.request(request.url,{method:request.method,headers:request.headers},r=>{response.writeHead(r.statusCode,r.headers);r.pipe(response);});
        upstream.on('error',()=>{response.writeHead(502);response.end();});request.pipe(upstream);
    });
    await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
    t.after(async()=>{for(const server of [proxy,target]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}});
    const config=new Configuration({persistStorage:false,purgeOnStart:false});
    const proxyConfiguration=new ProxyConfiguration({proxyUrls:[`http://127.0.0.1:${proxy.address().port}`]});
    const transport=await createCrawlerTransport({input:{maxConcurrency:1,maxRequestRetries:0},proxyConfiguration,config,verifyUrl:async url=>new URL(url)});
    try{const r=await transport.get(`http://127.0.0.1:${target.address().port}/product.json`);assert.equal(r.status,200);assert.equal(proxyCalls,1);assert.equal(targetCalls,1);}
    finally{await transport.close();}
});


