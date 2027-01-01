import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import Ajv from 'ajv';
import formats from 'ajv-formats';
const read = path => JSON.parse(fs.readFileSync(path));
const ajv = new Ajv({strict:false,allErrors:true});formats(ajv);
const rowSchema=ajv.compile(read('.actor/dataset_schema.json').fields);
const summarySchema=ajv.compile(read('.actor/key_value_store_schema.json').collections.summary.jsonSchema);
const evidence=read('audit/current/cloud-evidence.json');
for(const run of evidence){
    assert(summarySchema(run.summary),`${run.name}: ${JSON.stringify(summarySchema.errors)}`);
    const rows=read(`audit/current/${run.name}-rows.json`);
    assert.equal(rows.length,run.rowCount);assert.equal(run.rowCount,run.datasetTotal);
    assert(run.summary.requests<=100);
    assert.equal(run.output.products,`https://api.apify.com/v2/datasets/${run.datasetId}/items`);
    assert.equal(run.output.summary,`https://api.apify.com/v2/key-value-stores/${run.keyValueStoreId}/records/RUN_SUMMARY`);
    const keys=new Set();
    for(const row of rows){
        assert(rowSchema(row),`${run.name}: ${JSON.stringify(rowSchema.errors)}`);
        const key=`${new URL(row.url).hostname}:${row.id}:${row.variant_id}`;
        assert(!keys.has(key));keys.add(key);assert(!('#failed' in row));
    }
}
const cap=read('audit/current/release-rowcap-rows.json');
assert.equal(cap.length,1);assert.equal(cap[0].source_variant_count,8);
assert.equal(evidence.find(r=>r.name==='release-rowcap').status,'SUCCEEDED');
for(const name of ['verified-prefill','verified-empty']){
    const run=evidence.find(r=>r.name===name);
    // Explicit readiness blocker; passing evidence checks never means a clean
    // default run or Store certification.
    assert.equal(run.status,'FAILED');assert.equal(run.summary.stopReason,'rate_limited');assert.equal(run.rowCount,0);
}
const budget=evidence.find(r=>r.name==='verified-budget');
assert.equal(budget.summary.requests,1);assert.equal(budget.summary.stopReason,'request_budget');
const abort=read('audit/current/verified-abort-proof.json');
assert.equal(abort.status,'ABORTED');assert.equal(abort.summary.status,'ABORTED');assert(abort.summary.finishedAt);
assert.equal(abort.checkpoint.status,'ABORTED');assert(abort.checkpoint.pending>0);
assert(fs.readFileSync('audit/current/verified-abort-active-log.txt','utf8').includes('Fetching public resource'));
const production=read('audit/current/production-unchanged.json');
assert.deepEqual(production.before,production.after);
assert.deepEqual(JSON.parse(production.exampleRunInput.body),read('examples/api-input.json'));
const historicalCommit=read('audit/current/source-verification.json').runtimeCommit;
for(const item of read('audit/current/runtime-manifest.json')){
    // Git checks out LF on Linux; the raw uploaded Windows file hashes are
    // retained separately as provenance rather than used as portable hashes.
    const text=execFileSync('git',['show',`${historicalCommit}:${item.path}`],{encoding:'utf8'}).replaceAll('\r\n','\n');
    assert.equal(createHash('sha256').update(text).digest('hex'),item.normalizedSha256,item.path);
}
console.log('Current hosted rows, output URLs, budgets, abort, source hashes and production boundaries verified; default-run rate-limit blocker remains explicit.');
