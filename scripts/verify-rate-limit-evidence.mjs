import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Ajv from 'ajv';
import formats from 'ajv-formats';
import {DEFAULTS,normalizeInput} from '../src/index.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const base='audit/rate-limit-followup';
const ajv=new Ajv({strict:false,allErrors:true});formats(ajv);
const validate=ajv.compile(read('.actor/dataset_schema.json').fields);
const records=read(`${base}/cloud-evidence.json`);
const names=['final-default-empty-1','final-schema-prefill-1','final-api-example','final-schema-prefill-2','final-default-empty-2'];
const datasets=new Set();
for(const name of [...names,'final-strict-rowcap','final-pagination']){
    const record=records.find(r=>r.name===name);assert(record,name);
    const rows=read(`${base}/${name}-rows.json`);
    assert.equal(record.buildId,'8fDUwakBxq50keEQc');assert.equal(record.actId,'EcVXdeCli75Lqff51');
    assert.equal(record.status,'SUCCEEDED');assert.equal(record.summary.status,'SUCCEEDED');assert.equal(record.summary.failures.length,0);
    assert.equal(record.rowCount,rows.length);assert.equal(record.datasetTotal,rows.length);assert.equal(record.datasetItemCountAfterSettling,rows.length);
    assert.equal(record.output.products,`https://api.apify.com/v2/datasets/${record.datasetId}/items`);
    assert.equal(record.output.summary,`https://api.apify.com/v2/key-value-stores/${record.storeId}/records/RUN_SUMMARY`);
    assert.equal(record.options.memoryMbytes,256);assert.equal(record.options.timeoutSecs,300);
    const keys=new Set();for(const row of rows){assert(validate(row),JSON.stringify(validate.errors));assert(!('#failed'in row));assert(row.title&&row.images_urls.length);const key=`${row.id}:${row.variant_id}`;assert(!keys.has(key));keys.add(key);}
    if(names.includes(name)){
        assert.deepEqual(normalizeInput(read(`${base}/${name}-input.json`)),DEFAULTS);
        assert.equal(rows.length,3);assert.equal(record.summary.products,1);assert(record.summary.requests<=20);
        assert(rows.every(r=>r.id==='263612097'&&r.title==='Dark Roast Coffee'&&r.currency==='USD'&&r.url===DEFAULTS.startUrls[0].url));
        assert.deepEqual(rows.map(r=>r.price),[19.99,39.98,59.97]);datasets.add(record.datasetId);
    }
}
assert.equal(datasets.size,5);
const recovered=records.find(r=>r.name===names[0]);
assert.equal(recovered.summary.rateLimitResponses,3);assert.equal(recovered.summary.retries,3);assert.equal(recovered.summary.requests,5);
assert(recovered.summary.rateLimitWaitMillis>=170000&&recovered.summary.rateLimitWaitMillis<=195000);
const cap=read(`${base}/final-strict-rowcap-rows.json`);assert.equal(cap.length,1);assert.equal(cap[0].source_variant_count,8);
const paged=read(`${base}/final-pagination-rows.json`);assert.equal(paged.length,11);
const products=new Map();const pages=new Set();
for(const row of paged){const page=new URL(row.source_sitemap);assert.equal(page.origin,'https://www.tentree.com');assert(page.searchParams.has('from')&&page.searchParams.has('to'));pages.add(page.href);const record=products.get(row.id)??{count:0,total:row.source_variant_count};record.count++;products.set(row.id,record);}
assert.equal(pages.size,2);assert.equal(products.size,2);for(const p of products.values())assert.equal(p.count,p.total);
const pagination=records.find(r=>r.name==='final-pagination');assert.equal(pagination.summary.sitemapPages,8);assert.equal(pagination.summary.rateLimitResponses,2);assert(pagination.summary.rateLimitWaitMillis>=110000);
const abort=read(`${base}/final-abort-proof.json`);assert.equal(abort.status,'ABORTED');assert.equal(abort.summary.status,'ABORTED');assert.equal(abort.checkpoint.status,'ABORTED');assert(abort.summary.finishedAt&&abort.checkpoint.pending>0);
const production=read(`${base}/production-unchanged.json`);assert.deepEqual(production.before,production.after);assert.deepEqual(production.mutationsPerformedInThisFollowup,[]);
const privateActor=read(`${base}/private-configuration.json`);assert.equal(privateActor.isPublic,false);assert.equal(privateActor.defaultRunOptions.timeoutSecs,300);assert.deepEqual(JSON.parse(privateActor.exampleRunInput.body),DEFAULTS);
const local=read(`${base}/local-proxy-result.json`);assert.equal(local.exitCode,0);assert.equal(local.summary.status,'SUCCEEDED');assert.equal(local.summary.rows,3);
for(const entry of read(`${base}/runtime-manifest.json`))assert.equal(createHash('sha256').update(fs.readFileSync(entry.path,'utf8').replaceAll('\r\n','\n')).digest('hex'),entry.normalizedSha256,entry.path);
console.log('Five fresh default/prefill/API runs, recovered 429s, two-page real rows, strict cap, cancellation and unchanged production verified.');
