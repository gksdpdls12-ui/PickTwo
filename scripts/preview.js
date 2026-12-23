// This file is only loaded by Preview.html in the unzipped project.
if (offline) {
  const picker=document.createElement('input');
  picker.type='file';
  picker.accept='.png,.jpg,.jpeg,.webp';
  picker.multiple=true;
  picker.hidden=true;
  document.body.append(picker);
  const showFiles=(files)=>{
    const images=[...files].filter(f=>!f.name.startsWith('.') && /\.(jpe?g|webp|png)$/i.test(f.name));
    if(images.length<3 || images.length>32) {
      notice('JPG, PNG, WebP 시안 3~32장을 한 번에 선택하세요.');
      return;
    }
    images.sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true,sensitivity:'base'}) || (a.name<b.name?-1:a.name>b.name?1:0));
    if(customPreview)room.items.forEach(i=>URL.revokeObjectURL(i.src));
    customPreview=true;
    draft=null;
    room={title:'디자인 시안 월드컵',ballots:[],items:images.map((file,i)=>({
      name:'시안 '+String(i+1).padStart(2,'0'),src:URL.createObjectURL(file)
    }))};
    home();gallery();
  };
  document.addEventListener('click',e=>{
    if(!busy && e.target.closest('#tryImages'))picker.click();
  });
  picker.addEventListener('change',()=>{if(picker.files.length)showFiles(picker.files);picker.value='';});
  document.addEventListener('dragover',e=>e.preventDefault());
  document.addEventListener('drop',e=>{e.preventDefault();if(!busy&&!light.open&&!pop.open && e.dataTransfer.files.length)showFiles(e.dataTransfer.files);});
}
