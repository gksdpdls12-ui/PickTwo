// Isolated lightbox, no vote handlers. Zoom is relative to the fitted image.
const viewer = (() => {
  const stage=$('stage'), img=$('fullImage'), label=$('lightLoading');
  let list=[], index=0, s=1, x=0, y=0, width=0, height=0, loaded=false;
  let gesture=null, taps=null;
  const pointers = new Map();
  $('lightClose').innerHTML=icon('x',26);
  $('less').innerHTML=icon('minus');
  $('more').innerHTML=icon('plus');
  $('fit').innerHTML=icon('fit');
  const clamp=(v,max)=>Math.min(max,Math.max(-max,v));
  function paint() {
    x=clamp(x,Math.max(0,(width*s-stage.clientWidth)/2));
    y=clamp(y,Math.max(0,(height*s-stage.clientHeight)/2));
    img.style.transform=`translate3d(${x}px,${y}px,0) scale(${s})`;
    $('percent').textContent = Math.round(s*100)+'%';
    $('less').disabled=s<=1;
    $('more').disabled=s>=8;
    stage.style.cursor=s>1?'grab':'zoom-in';
  }
  function fit() {
    if (!loaded) return;
    const ratio=Math.min((stage.clientWidth-12)/img.naturalWidth,(stage.clientHeight-12)/img.naturalHeight);
    width = img.naturalWidth*ratio;
    height = img.naturalHeight*ratio;
    img.style.width=width+'px';
    img.style.height=height+'px';
    s=1;x=y=0;paint();
  }
  function zoom(to,a=0,b=0) {
    if (!loaded) return;
    const n=Math.min(8,Math.max(1,to));
    x=a-(a-x)*n/s; y=b-(b-y)*n/s;
    s=n; paint();
  }
  function show(i) {
    index=(i+list.length)%list.length;
    const item=list[index];
    $('lightName').textContent=item.name;
    $('lightCount').textContent=list.length>1 ? (index+1)+' / '+list.length : '';
    $('browse').hidden=list.length<2;
    taps=null; pointers.clear();gesture=null;
    loaded=false;img.style.visibility='hidden';label.textContent='불러오는 중…';
    img.alt=item.name;
    img.onload=()=>{loaded=true;label.textContent='';fit();img.style.visibility='visible';};
    img.onerror=()=>{label.textContent='이미지를 불러오지 못했어요. 눌러서 다시 시도해 주세요.';};
    img.src=item.src;
  }
  function point(e) {
    const r=stage.getBoundingClientRect();
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
  }
  function metrics() {
    const [p,q]=[...pointers.values()];
    return q ? {x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.max(1,Math.hypot(p.x-q.x,p.y-q.y))} : p;
  }
  function begin() {
    gesture=pointers.size ? {base:metrics(), x,y,s, time:performance.now(), moved:false} : null;
  }
  stage.addEventListener('pointerdown',e=>{
    if (!loaded || e.button!==0) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,point(e));
    if (pointers.size>1) taps=null;
    begin();
  });
  stage.addEventListener('pointermove',e=>{
    if (!pointers.has(e.pointerId)||!gesture) return;
    pointers.set(e.pointerId,point(e));
    const p=metrics(), base=gesture.base;
    if (Math.hypot(p.x-base.x,p.y-base.y)>5 || p.d) gesture.moved=true;
    s=p.d ? Math.min(8,Math.max(1,gesture.s*p.d/base.d)) : gesture.s;
    x=p.x-(base.x-gesture.x)*s/gesture.s;
    y=p.y-(base.y-gesture.y)*s/gesture.s;
    paint();
  });
  function end(e) {
    if (!pointers.has(e.pointerId)) return;
    if (e.type==='pointerup' && gesture && pointers.size===1 && !gesture.moved && performance.now()-gesture.time<360) {
      const p=point(e);
      if (e.pointerType==='mouse' || (taps && performance.now()-taps.time<330 && Math.hypot(taps.x-p.x,taps.y-p.y)<40)) {
        zoom(s>1?1:2.3,p.x,p.y); taps=null;
      } else taps={...p,time:performance.now()};
    }
    pointers.delete(e.pointerId);begin();
    if (gesture) gesture.moved=true;
  }
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>stage.addEventListener(type,end));
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    const p=point(e);
    zoom(s*Math.exp(-Math.max(-150,Math.min(150,e.deltaY))*.0025),p.x,p.y);
  },{passive:false});
  label.onclick=()=>{if (!loaded) show(index);};
  $('more').onclick=()=>zoom(s*1.5);
  $('less').onclick=()=>zoom(s/1.5);
  $('fit').onclick=$('percent').onclick=fit;
  $('next').onclick=()=>show(index+1);
  $('prev').onclick=()=>show(index-1);
  $('lightClose').onclick=()=>light.close();
  light.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey) return;
    const fn = ({'+':()=>zoom(s*1.5),'=':()=>zoom(s*1.5),'-':()=>zoom(s/1.5),'0':fit,ArrowLeft:()=>show(index-1),ArrowRight:()=>show(index+1)})[e.key];
    if (fn) {e.preventDefault();fn();}
  });
  light.addEventListener('close',()=>{list=[];loaded=false;img.onload=img.onerror=null;img.removeAttribute('src');pointers.clear();});
  new ResizeObserver(()=>{if (light.open) fit();}).observe(stage);
  return (items,position=0)=>{
    list=items;
    if (!light.open) light.showModal();
    show(position);
    $('lightClose').focus({preventScroll:true});
  };
})();
