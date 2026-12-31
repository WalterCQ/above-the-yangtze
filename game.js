'use strict';
const $=s=>document.querySelector(s);
const canvas=$('#game'), stick=$('#stick'), help=$('dialog');
const held=new Float32Array(13), pulse=new Float32Array(13);
const pointers=new Map();
function reset(){
  pointers.clear(); held.fill(0); pulse.fill(0); pulse[11]=-1;
  $('i').style.transform='';
  document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'));
}
reset();
window.readCableInput=i=>{
  const value=held[i]+pulse[i];
  pulse[i]=i===11?-1:0;
  return value;
};
function release(e){
  const p=pointers.get(e.pointerId);
  if(!p)return;
  pointers.delete(e.pointerId);
  if(p.el===stick){held[0]=held[1]=0;$('i').style.transform=''}
  if(p.key){held[p.key]=0;p.el.classList.remove('down')}
  if(p.el===canvas && e.type==='pointerup' && !p.drag){
    pulse[11]=e.clientX/innerWidth;pulse[12]=1-e.clientY/innerHeight;
  }
}
function move(e){
  const p=pointers.get(e.pointerId);
  if(!p)return;
  if(p.el===stick){
    const r=stick.getBoundingClientRect(), x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2;
    const radius=r.width*.3, len=Math.max(radius,Math.hypot(x,y));
    held[0]=x/len;held[1]=-y/len;
    $('i').style.transform='translate('+x*radius/len+'px,'+y*radius/len+'px)';
  }else if(p.el===canvas){
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.drag && Math.hypot(dx,dy)<5)return;
    p.drag=true;p.x=e.clientX;p.y=e.clientY;
    pulse[2]+=dx*150/innerWidth;pulse[3]+=dy*85/innerHeight;
  }
}
for(const el of document.querySelectorAll('#game,#stick,[data-key],[data-step]')){
  el.onpointerdown=e=>{
    if(e.button!==0 || [...pointers.values()].some(p=>p.el===el))return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const key=Number(el.dataset.key);
    pointers.set(e.pointerId,{el,key,x:e.clientX,y:e.clientY});
    if(key){
      held[key]=1;pulse[key===8?7:key]=1;el.classList.add('down');
    }
    if(el.dataset.step)pulse[4]+=Number(el.dataset.step);
    move(e);
  };
  el.onpointermove=move;
  el.onlostpointercapture=el.onpointerup=el.onpointercancel=release;
  el.oncontextmenu=e=>e.preventDefault();
}
window.addEventListener('blur',reset);
window.addEventListener('resize',reset);
document.addEventListener('visibilitychange',reset);
$('#help').onclick=()=>{reset();help.showModal()};
$('#start').onclick=async()=>{
  $('#start').hidden=true;
  const out=$('output');
  out.value='正在加载 0%';
  try{
    if(!window.DecompressionStream || !window.WebGL2RenderingContext)throw Error('WebGL2 / gzip');
    const response=await fetch('Build/wasm.bin');
    if(!response.ok)throw Error(response.status);
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const wasm=await new Response(stream,{headers:{'Content-Type':'application/wasm'}}).blob();
    const codeUrl=URL.createObjectURL(wasm);
    await createUnityInstance(canvas,{
      dataUrl:'Build/data.bin',frameworkUrl:'Build/Web.framework.js',codeUrl,
      streamingAssetsUrl:'StreamingAssets',companyName:'XMUM SWE405',productName:'Above the Yangtze',
      productVersion:'1.0',devicePixelRatio:Math.min(1.5,1280/innerWidth),
      showBanner:(msg,type)=>console.error(type,msg)
    },p=>out.value='正在加载 '+Math.floor(100*p)+'%');
    window.addEventListener('pagehide',()=>URL.revokeObjectURL(codeUrl),{once:true});
    $('#intro').hidden=true;$('#pad').hidden=false;
    canvas.focus();
  }catch(error){out.value='加载失败，请用系统浏览器打开。';console.error(error)}
};
