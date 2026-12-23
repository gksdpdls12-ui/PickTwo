import { createHash } from 'node:crypto';
import '../public/engine.js';

const { normalize, key } = globalThis.Cup;
const digest = value => createHash('sha256').update(value).digest();
class BadRequest extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireThat(yes, status, message) {
  if (!yes) throw new BadRequest(status, message);
}
function reply(data,status=200) {
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
function string(value, limit, label) {
  requireThat(typeof value === 'string',400,label + '을 확인해 주세요.');
  const s = normalize(value);
  requireThat(s.length && s.length <= limit,400,label + '은 1~' + limit + '자로 적어 주세요.');
  return s;
}
function readOwner(req) {
  const secret = req.headers.get('x-picktwo') || '';
  return /^[a-f0-9]{64}$/.test(secret) ? digest(secret).toString('hex') : null;
}
async function input(req) {
  requireThat(req.headers.get('content-type')?.split(';')[0] === 'application/json',415,'JSON 요청이 필요해요.');
  const body = await req.text();
  requireThat(body.length < 16384,413,'입력 내용이 너무 길어요.');
  try {
    const value = JSON.parse(body);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  throw new BadRequest(400,'입력 내용을 확인해 주세요.');
}
function publicRoom(room,owner) {
  const { title, items, ballots, revision } = room;
  return { title, items, revision, ballots: ballots.map(b=>({
    name:b.name, picks:b.picks, mine:b.owner === owner, version:b.version
  }))};
}
function parseRoom(raw,config) {
  const data=raw ? JSON.parse(raw) : {ballots:[],revision:0};
  return {title:'디자인 시안 월드컵', items:config.items, ballots:data.ballots,revision:data.revision};
}
async function vote(req,config,store,owner) {
  const id=config.id;
  requireThat(owner,400,'내 투표를 확인할 수 없어요. 브라우저 저장 설정을 확인해 주세요.');
  const data = await input(req);
  const name = string(data.name,12,'닉네임');
  const picks = data.picks;
  requireThat(Array.isArray(picks) && picks.length === 2 && picks[0] !== picks[1],400,'서로 다른 시안 2개를 선택해 주세요.');
  for (let attempt = 0; attempt < 20; attempt++) {
    const previous = await store.get(id);
    const room = parseRoom(previous,config);
    requireThat(picks.every(i=>Number.isInteger(i) && i >= 0 && i < room.items.length),400,'등록된 시안을 선택해 주세요.');
    const byName = room.ballots.find(b => key(b.name) === key(name));
    const mine = room.ballots.find(b => b.owner === owner);
    requireThat(!byName || byName === mine,409,'이미 사용 중인 닉네임이에요. 다른 이름으로 제출해 주세요.');
    requireThat(!mine || mine.name === name,409,'이 브라우저로 이미 투표했어요. 내 투표에서 수정할 수 있어요.');
    // A retry after an interrupted response must not count as a second vote.
    if (mine && picks.every(i=>mine.picks.includes(i))) return reply(publicRoom(room,owner));
    requireThat((mine?.version ?? 0) === data.version,409,'다른 창에서 선택이 바뀌었어요. 팀 결과에서 최신 선택을 확인해 주세요.');
    if (mine) {
      mine.picks = picks;
      mine.version++;
    } else {
      requireThat(room.ballots.length < 200,409,'참여 가능한 인원을 초과했어요.');
      room.ballots.push({ owner, name, picks, version:1 });
    }
    room.revision++;
    if (await store.replace(id,previous,JSON.stringify({ballots:room.ballots,revision:room.revision}))) return reply(publicRoom(room,owner));
    await new Promise(resolve=>setTimeout(resolve,10+Math.random()*65));
  }
  throw new BadRequest(503,'동시에 제출한 팀원이 많아요. 잠시 후 다시 눌러 주세요.');
}
export function createHandler({ store, config }) {
  return async request => {
    try {
      const q = new URL(request.url).searchParams;
      const get = request.method === 'GET';
      requireThat(get || request.method === 'POST',405,'지원하지 않는 요청이에요.');
      requireThat(request.headers.get('sec-fetch-site') !== 'cross-site',403,'해당 투표 페이지에서 다시 시도해 주세요.');
      requireThat(config?.id && q.get('v')===config.id && !q.has('action'),409,'시안이 바뀌었어요. 새로고침한 뒤 다시 열어 주세요.');
      requireThat(store,503,'팀 투표를 열려면 Vercel에서 Upstash for Redis를 연결하고 다시 배포해 주세요.');
      const owner=readOwner(request);
      if (get) return reply(publicRoom(parseRoom(await store.get(config.id),config),owner));
      return await vote(request,config,store,owner);
    } catch (err) {
      if (err instanceof BadRequest) return reply({error:err.message},err.status);
      return reply({error:'저장소에 연결하지 못했어요. 네트워크와 Redis 연결을 확인하고 다시 시도해 주세요.'},503);
    }
  };
}
