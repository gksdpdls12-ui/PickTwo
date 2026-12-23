// Redis keys are opaque. Room data is small, so use one compare-and-swap per vote.
// This prevents two serverless instances that read the same snapshot from losing votes.
const CAS = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1`;

export function redisStore(env) {
  const poll = id => 'picktwo:simple:'+(env.VERCEL_PROJECT_ID||'default')+':'+id;
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  async function redis(...command) {
    const r = await fetch(url, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(command)
    });
    const data = await r.json();
    if (!r.ok || data.error || !Object.hasOwn(data,'result')) throw Error('Redis request failed');
    return data.result;
  }
  return {
    async get(id) { return redis('GET', poll(id)); },
    async replace(id, current, next) {
      if(current===null) return (await redis('SET',poll(id),next,'NX'))==='OK' ? 1 : 0;
      return redis('EVAL', CAS, 1, poll(id), current, next);
    }
  };
}
