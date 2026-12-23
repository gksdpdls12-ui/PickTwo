import { test } from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createHandler} from '../server/handler.js';
import {memoryStore} from '../scripts/memory.mjs';
import {redisStore} from '../server/store.js';

const {bracket,shuffle,ranking} = globalThis.Cup;
test('11 options: 3 play-ins, 4 quarterfinals, 2 semifinals, no final',()=>{
  const ids=shuffle(11), history=[], rounds=[], seen=new Set();
  let r;
  while ((r=bracket(ids,history)).pair) {
    if (!history.length) assert.equal(r.byes,5);
    rounds.push(r.round);
    r.pair.forEach(i=>seen.add(i));
    history.push(r.pair[0]);
  }
  assert.equal(seen.size,11);
  assert.deepEqual(rounds,['예선','예선','예선','8강','8강','8강','8강','4강','4강']);
  assert.equal(new Set(r.finalists).size,2);
  assert.equal(bracket(ids,history.slice(0,-1)).round,'4강');
  assert.throws(()=>bracket(ids,[35]));
  assert.throws(()=>bracket([...ids,ids[0]]));
});
test('all sizes 3–32: unique entries, no eliminated return, always n-2 decisions',()=>{
  for(let n=3;n<=32;n++) for(let k=0;k<25;k++) {
    const ids=shuffle(n);
    assert.equal(new Set(ids).size,n);
    const out=new Set(),history=[];
    let r;
    while((r=bracket(ids,history)).pair){
      const [a,b]=r.pair;
      assert.notEqual(a,b);
      assert.ok(!out.has(a)&&!out.has(b));
      const winner=Math.random()>.5?a:b;
      history.push(winner);out.add(winner===a?b:a);
    }
    assert.equal(history.length,n-2);
    assert.deepEqual(new Set(r.finalists),new Set(ids.filter(i=>!out.has(i))));
  }
});
test('ties, unvoted designs and per-voter totals',()=>{
  const rows=ranking(['A','B','C','D'].map(name=>({name})),[{name:'가',picks:[0,1]},{name:'나',picks:[0,2]}]);
  assert.deepEqual(rows.map(r=>r.rank),[1,2,2,null]);
  assert.deepEqual(rows.map(r=>r.tied),[false,true,true,false]);
  assert.equal(rows.reduce((n,r)=>n+r.votes,0),4);
});
const token=()=>randomBytes(32).toString('hex');
const demoPNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const call=(handle,query,body,headers={})=>{
  const opts=body===undefined?{headers}:Buffer.isBuffer(body)?
    {method:'POST',headers:{'content-type':'image/png',...headers},body}:
    {method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)};
  return handle(new Request('http://example.local/api/poll?'+query,opts));
};
async function sample(n=11) {
  const id=token().slice(0,32);
  const items=Array.from({length:n},(_,i)=>({name:'시안 '+i,src:'art-'+i+'.jpg'}));
  const config={id,items};
  const handle=createHandler({store:memoryStore(),config});
  return {handle,items,id,config,
    vote:(key,name,picks,version=0)=>call(handle,'v='+id,{name,picks,version},{'x-picktwo':key}),
    view:async key=>(await call(handle,'v='+id,undefined,key?{'x-picktwo':key}:{})).json()};
}
test('fixed poll at root, no publishing or uploading, no cross-version edits',async()=>{
  const {handle,items,config,view,vote,id}=await sample();
  assert.deepEqual((await view()).items,items);
  assert.equal((await call(handle,'action=upload',demoPNG)).status,409);
  assert.equal((await call(handle,'action=publish',{})).status,409);
  assert.equal((await call(handle,'v=old')).status,409);
  assert.equal((await call(createHandler({store:null,config}),'v='+id)).status,503);
  const k=token();
  assert.equal((await vote(k,'테스트',[0,1])).status,200);
  assert.equal((await view(k)).ballots[0].mine,true);
  assert.equal((await view()).ballots[0].mine,false);
  assert.ok(!JSON.stringify(await view()).includes('owner'));
});
test('10 simultaneous submissions, edits and retries keep 10 voters and exactly 20 votes',async()=>{
  const {vote,view}=await sample();
  const keys=Array.from({length:10},token);
  const send=(edit)=>Promise.all(keys.map((k,i)=>vote(k,'디자인팀 '+i,edit?[10,i]:[i,(i+1)%10],edit?1:0)));
  for(const r of await send(false))assert.equal(r.status,200);
  assert.equal((await view()).ballots.length,10);
  for(const r of await send(true))assert.equal(r.status,200);
  for(const r of await send(true))assert.equal(r.status,200);
  const data=await view();
  assert.equal(data.revision,20);
  assert.equal(data.ballots.length,10);
  const ranks=ranking(data.items,data.ballots);
  assert.equal(ranks[0].votes,10);
  assert.equal(ranks[0].i,10);
  assert.equal(ranks.reduce((n,row)=>n+row.votes,0),20);
  for(const k of keys)assert.equal((await view(k)).ballots.filter(b=>b.mine).length,1);
});
test('name collisions, browser lock, invalid picks, conflicting edits and duplicate submit',async()=>{
  const {vote,view}=await sample(),a=token(),b=token();
  for(const picks of [[1],[1,1],[-1,2],[2,11],[2,3,4],['0',2]])assert.equal((await vote(a,'가',picks)).status,400);
  assert.equal((await vote(a,'  ',[1,2])).status,400);
  const pair=await Promise.all([vote(a,'  Pick  ',[1,2]),vote(b,'ｐＩＣＫ',[3,4])]);
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,409]);
  const owner=pair[0].ok?a:b;
  assert.equal((await vote(owner,'다른 사람',[1,2])).status,409);
  const current=(await view(owner)).ballots[0];
  const two=await Promise.all([vote(owner,current.name,[6,7],1),vote(owner,current.name,[8,9],1)]);
  assert.deepEqual(two.map(r=>r.status).sort(),[200,409]);
  assert.equal((await view()).ballots.length,1);
  assert.equal((await view()).revision,2);
});
test('Upstash adapter accepts both integration variable names and sends only server-side requests',async t=>{
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(opts.headers.Authorization,'Bearer private-test');
    const cmd=JSON.parse(opts.body);sent.push(cmd);
    return Response.json({result:cmd[0]==='PING'?'PONG':1});
  });
  for(const prefix of ['KV_REST_API','UPSTASH_REDIS_REST']){
    const store=redisStore({[prefix+'_URL']:'https://example.invalid',[prefix+'_TOKEN']:'private-test'});
    await store.get('abc');
    await store.replace('abc',null,'body');
    await store.replace('abc','body','new');
  }
  assert.equal(sent[1][0],'SET');assert.equal(sent[1][3],'NX');
  assert.equal(sent[2][0],'EVAL');assert.equal(sent[2][2],1);
  assert.deepEqual(sent[2].slice(2),[1,'picktwo:simple:default:abc','body','new']);
  assert.equal(redisStore({}),null);
});

import {build} from '../build.mjs';
import {mkdtemp,rm,mkdir,writeFile,readFile,readdir,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('11 originals get natural file ordering and stable identities; changed designs start a separate tally', async()=>{
  const folder=await mkdtemp(join(tmpdir(),'picktwo-build-'));
  try {
    const input=join(folder,'images');
    await mkdir(input);
    await writeFile(join(input,'안내.txt'),'ignored');
    assert.equal((await build(folder)).id,'');
    const put=async (i,bytes)=>writeFile(join(input,'한글 그림 '+i+'.PNG'),bytes);
    for(let i=11;i>=1;i--)await put(i,Buffer.concat([demoPNG,Buffer.from([i])]));
    const a=await build(folder);
    assert.equal(a.items.length,11);
    assert.equal(a.id,(await build(folder)).id);
    for(let i=0;i<11;i++){
      assert.equal(a.items[i].name,'시안 '+String(i+1).padStart(2,'0'));
      const out=await readFile(join(folder,'public',a.items[i].src));
      assert.deepEqual(out,Buffer.concat([demoPNG,Buffer.from([i+1])]));
    }
    await put(7,demoPNG);
    assert.notEqual(a.id,(await build(folder)).id);
    await unlink(join(input,'한글 그림 10.PNG'));
    assert.equal((await build(folder)).items.length,10);
    assert.equal((await readdir(join(folder,'public'))).filter(n=>n.startsWith('art-')).length,10);
  }finally{await rm(folder,{recursive:true,force:true});}
});
