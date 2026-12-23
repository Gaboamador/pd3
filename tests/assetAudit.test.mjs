import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAssets } from '../scripts/audit-assets.mjs';

test('asset audit checks all catalog categories and groups missing references',()=>{
 const r=auditAssets();
 for(const category of ['primary','secondary','iconic','attachment','perk','overkillMod','plate','armor','throwable','deployable','tool','legacySkill','legacyGroup','skill3','role','rolePerk','heist','slot'])assert.ok(r.totals[category].checked>0,category);
 assert.deepEqual(r.sheetErrors,[]);
 assert.equal(r.referenceCount,r.issues.reduce((n,i)=>n+i.references.length,0));
 assert.equal(new Set(r.issues.map(i=>JSON.stringify([i.category,i.key,i.status]))).size,r.issues.length);
 for(const i of r.issues.filter(i=>i.category==='attachment'))assert.ok(i.references.every(ref=>ref.context.includes('map:')));
});
test('missing files and sprite sheets are detected without modifying data',()=>{
 const r=auditAssets({root:new URL('./nonexistent-fixture/',import.meta.url)});
 assert.ok(r.sheetErrors.length>0);
 assert.equal(r.totals.skill3.missing,r.totals.skill3.checked);
 assert.ok(r.totals.primary.invalid>0);
});
