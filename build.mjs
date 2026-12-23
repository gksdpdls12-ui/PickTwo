import {readdir,readFile,writeFile,copyFile,rm,mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const sort=(a,b)=>a.localeCompare(b,'ko',{numeric:true,sensitivity:'base'}) || (a<b?-1:a>b?1:0);
export async function build(root=fileURLToPath(new URL('.',import.meta.url))) {
  const folder=join(root,'images'), out=join(root,'public');
  await mkdir(out,{recursive:true});
  const files=await readdir(folder,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
  const names=files.filter(f=>f.isFile()&&!f.name.startsWith('.')&&/\.(png|jpg|jpeg|webp)$/i.test(f.name)).map(f=>f.name).sort(sort);
  if (names.length && (names.length<3 || names.length>32)) throw Error('images 폴더에 JPG, PNG, WebP 이미지 3~32장을 넣어 주세요.');
  const items=[], digests=[];
  for (const [index,name] of names.entries()) {
    const path=join(folder,name), data=await readFile(path);
    const ext=extname(name).toLowerCase();
    const valid=ext==='.png' ? data.subarray(0,8).toString('hex')==='89504e470d0a1a0a' :
      ext==='.webp' ? data.toString('ascii',0,4)==='RIFF' && data.toString('ascii',8,12)==='WEBP' :
      data.subarray(0,3).toString('hex')==='ffd8ff';
    if(!valid)throw Error('이미지 형식과 확장자를 확인해 주세요. '+name);
    const digest=createHash('sha256').update(data).digest('hex');
    const tag=String(index+1).padStart(2,'0');
    const src='art-'+tag+'-'+digest.slice(0,16)+ext;
    await copyFile(path,join(out,src));
    items.push({name:'시안 '+tag,src});
    digests.push(digest);
  }
  const previous=(await readdir(out)).filter(f=>/^art-\d\d-[a-f0-9]{16}\.(png|jpe?g|webp)$/.test(f));
  for(const old of previous)if(!items.some(x=>x.src===old))await rm(join(out,old));
  const id=names.length ? createHash('sha256').update(digests.join('.')).digest('hex').slice(0,32) : '';
  const data={id,items};
  await writeFile(join(out,'designs.js'),'globalThis.PickTwoPoll = '+JSON.stringify(data)+';\n');
  console.log(names.length ? names.length+'개 시안으로 투표 준비 완료' : '이미지가 없어 예시 시안 11개로 연습 모드를 열어요.');
  return data;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await build();
