"use strict";
/* 小紅血球：只在自然的停頓冒出來。浮動的同一時間一則、隔至少 8 分鐘、7 秒自己走，模擬考和搜尋時不出現 */
const TONE={all:"混著來",g:"只鼓勵",q:"只情勒",r:"只嗆",off:"安靜"};
window.Cell={
  L:null,last:0,gap:8*6e4,n:0,ok:0,bad:0,box:null,act:Date.now(),sit:Date.now(),used:{},
  tone(){return TONE[S.pet]?S.pet:"all"},
  /* 衝刺模式一律很兇，除非選了只鼓勵或安靜 */
  mad(){return S.mode==="sprint"&&!["g","off"].includes(this.tone())},
  line(ev){
    const t=this.tone(),d=this.L?.[ev];if(!d||t==="off")return null;
    const l=(this.mad()?d.x:t==="all"?[...d.g,...d.q,...d.r]:d[t])||[],u=this.used[ev]||[],p=l.filter(x=>!u.includes(x)),s=(p.length?p:l)[Math.floor(Math.random()*(p.length||l.length))];
    this.used[ev]=[...(p.length>1?u:[]),s];return s;
  },
  /* 放在頁面裡的一句，不會浮動 */
  quip(ev,face=0){const s=this.line(ev);return s?el("p",{class:"quip"+(this.mad()?" mad":"")},rbc(this.mad()?4+(ev.length%2):face),el("span",{},s)):null},
  score(p){return this.quip(p>=.85?"high":p>=.5?"mid":"low",p>=.85?3:p>=.5?0:2)},
  busy(){return !!(document.querySelector(".exam,dialog[open]")||location.hash.startsWith("#/exam/run")||document.hidden)},
  pop(ev,face=0){
    const now=Date.now();if(this.box||this.busy()||now-this.last<this.gap)return false;
    const s=this.line(ev);if(!s)return false;this.last=now;
    const b=this.box=el("div",{class:"pop"+(this.mad()?" mad":"")},rbc(this.mad()?4+(ev.length%2):face),el("p",{role:"status"},s),el("button",{type:"button","aria-label":"關閉",onclick:()=>{this.gap=Math.min(this.gap*2,36e5);this.hide()}},"✕"));
    document.body.append(b);let t=setTimeout(()=>this.hide(),7e3);
    b.onpointerenter=()=>clearTimeout(t);b.onpointerleave=()=>{clearTimeout(t);t=setTimeout(()=>this.hide(),2500)};return true;
  },
  hide(){const b=this.box;if(!b)return;b.classList.add("bye");this.box=null;setTimeout(()=>b.remove(),260)},
  /* 每次作答都會呼叫，只記連對、連錯 */
  mark(ok){if(ok){this.ok++;this.bad=0}else{this.bad++;this.ok=0}},
  /* 逐題作答時站在詳解旁邊說一句。平時哄你，衝刺罵你 */
  side(ok){return this.quip(this.ok===5?"ok5":this.ok&&this.ok%10===0?"ok10":this.bad===3?"bad3":ok?"yes":"no",ok?[0,1,3][this.ok%3]:2)},
  /* 一天最多一次的提醒 */
  once(ev,face){const d=today();S.petd||={};if(S.petd[ev]===d)return false;if(!this.pop(ev,face))return false;S.petd[ev]=d;save();return true},
  tick(){
    if(document.hidden)return;const now=Date.now(),h=new Date().getHours();
    if(now-this.sit>50*6e4&&now-this.act<6e4&&this.pop("rest",1)){this.sit=now;return}
    if(h<5&&now-this.act<6e4)this.once("night",2);
  },
  wake(){
    const now=Date.now(),away=now-this.act;this.act=now;if(away<10*6e4)return;this.sit=now;this.ok=this.bad=0;if(away<36e5*6)setTimeout(()=>this.pop("idle"),600);
  },
  async start(){
    try{this.L=await get("data/cell.json",1)}catch{return}
    const f=document.querySelector("footer"),s=el("select",{onchange(){S.pet=s.value;save();Cell.hide();if(S.mode==="sprint"&&/^#?\/?$/.test(location.hash))route();if(s.value!=="off"){Cell.last=0;Cell.pop("high",3)}}},Object.entries(TONE).map(([k,t])=>el("option",{value:k,selected:k===this.tone()},t)));
    f.append(el("label",{class:"pets"},"小紅血球 ",s));
    for(const e of ["pointerdown","keydown","scroll"])addEventListener(e,()=>this.wake(),{passive:true,capture:true});
    addEventListener("hashchange",()=>this.hide());setInterval(()=>this.tick(),3e4);
    const near=Object.entries(S.exam).some(([k,t])=>subject(k)&&t>Date.now()&&t-Date.now()<DAY),l=S.log[S.log.length-1]?.[1];
    setTimeout(()=>{if(near)this.once("soon",1);else if(l&&Date.now()-l>3*DAY)this.once("back",2)},2500);
  }
};
