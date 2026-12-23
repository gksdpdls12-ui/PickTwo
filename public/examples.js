// These 11 original vector studies only run in the practice room.
(() => {
  const times = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  function card(bg, ink, motif, title, mark, type='Arial, sans-serif') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 800 800">
    <rect width="800" height="800" fill="${bg}"/>
    <g font-family="Arial,sans-serif" font-weight="bold" fill="${ink}" font-size="21" letter-spacing="1.5">
      <path d="M45 70H755" stroke="${ink}" stroke-width="2"/>
      <text x="46" y="50">STUDIO SERIES</text><text text-anchor="end" x="755" y="50">${mark}</text>
    </g>
    <g transform="translate(400 354)" fill="${ink}">${motif}</g>
    <text fill="${ink}" x="396" y="751" text-anchor="middle" font-family="${type}" font-size="163" font-weight="bold" letter-spacing="-10" textLength="700" lengthAdjust="spacingAndGlyphs">${title}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg);
  }
  const flowers = (n, color, r=96) => times(n, i=>`<ellipse cy="-132" ry="130" rx="${r}" fill="${color}" transform="rotate(${i*360/n})"/>`);
  const orbit = (n, color) => times(n, i=>`<ellipse rx="252" ry="128" fill="none" stroke="${color}" stroke-width="6" transform="rotate(${i*180/n})"/>`);
  const samples = [
    card('#2846f3','#f5f5ea',orbit(15,'#fafcfa')+'<circle r="56" fill="#d8ff41"/>','Orbit','MOTION 01'),
    card('#ffadcb','#252332',flowers(8,'#fb4f25',88)+'<circle r="98"/><circle r="29" fill="#fff5da"/>','Bloom','FLORA 02','Georgia,serif'),
    card('#d7ff47','#151716',times(9,i=>`<rect x="-180" y="-180" width="360" height="360" rx="${i*19}" fill="${i%2?'#d7ff47':'#151716'}" transform="rotate(${i*10}) scale(${1-i*.103})"/>`),'FORM','SHAPE 03'),
    card('#151637','#fff4e9',times(13,i=>`<path d="M-400 ${i*36-186} Q-240 ${i*35-400} 0 ${i*35-173}T400 ${i*35-250}" fill="none" stroke="${i%3===0?'#ff93ce':'#5c77ff'}" stroke-width="21"/>`),'WAVES','TIDE 04'),
    card('#f76432','#241315',times(3,i=>`<circle cx="${(i-1)*202}" cy="${[80,-92,80][i]}" r="145" fill="#ffe6ba"/><circle cx="${(i-1)*200}" cy="${[58,-65,58][i]}" r="105"/><circle cx="${(i-1)*200+20}" cy="${[22,-100,22][i]}" r="48" fill="#ffe6ba"/>`),'Focus','POINT 05'),
    card('#ece5ff','#4232be',times(24,i=>`<path d="M0 0Q-70-83 0-241L-36-236Q-91-101 0 0" transform="rotate(${i*15})"/>`)+'<circle r="65" fill="#fc8aaf"/>','Spiral','CURVE 06','Georgia,serif'),
    card('#103f30','#fffbe2',flowers(5,'#fcef88',121)+'<circle r="67" fill="#ff7c47"/>','Flora','GARDEN 07','Georgia,serif'),
    card('#fff0d8','#212226',times(4,i=>`<path d="M-263 -50L-93 -148 86 -48 254 -149 254 -73 86 28-93 -73-263 25Z" transform="translate(0,${i*107-101})" fill="${['#3043c6','#f49db0','#ff5b26','#272320'][i]}"/>`),'Layers','PAPER 08'),
    card('#a0ddff','#171a3e',times(11,i=>`<ellipse cy="${-219+i*44}" rx="${75+Math.sin(i*Math.PI/10)*201}" ry="28" fill="${i%4===0?'#292953':'#3251ff'}" transform="rotate(23)"/>`),'Tempo','BEAT 09'),
    card('#ffe649','#1f1927',times(8,i=>`<circle r="${246-29*i}" fill="${i%2?'#f44e37':'#1f1927'}" cx="${7*i}" cy="${24-12*i}"/>`),'RADIO','SOUND 10'),
    card('#201a22','#f7ede8',times(5,i=>`<path fill="${['#ff8870','#ffadc9','#be96ff','#5c65ff','#b9ecff'][i]}" transform="translate(${i*123-246} ${i%2?-86:50}) scale(.8 1.1)" d="M0 -130Q15 -27 116 0Q15 27 0 130Q-15 27-116 0Q-15-27 0-130"/>`),'Gleam','LIGHT 11','Georgia,serif')
  ];
  globalThis.examples = samples.map((src,i)=>({name:'시안 '+String(i+1).padStart(2,'0'),src}));
})();
