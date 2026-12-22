"use strict";
const $=s=>document.querySelector(s), main=$("#main");
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){if(k.startsWith("on"))e[k]=a[k];else if(a[k]===true)e.setAttribute(k,"");else if(a[k]!=null&&a[k]!==false)e.setAttribute(k,a[k])}e.append(...c.flat().filter(x=>x!=null));return e};
const DAY=864e5, kbd=k=>el("kbd",{},k);

/* 學習紀錄：存在這台裝置的瀏覽器 */
let S={cards:{},q:{},term:null,saved:0,music:null,cram:null,exam:{},mode:"calm",step:{},theme:"auto",day:{},fav:{},sort:"order",log:[],pf:{},ex:null,exh:[],part:{}};
try{S=Object.assign(S,JSON.parse(localStorage.getItem("bs")||"{}"))}catch{}
const save=()=>{try{localStorage.setItem("bs",JSON.stringify(S))}catch{}badge();if(window.IXok)Cloud.later(()=>S)};
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
/* 複習排程用 ts-fsrs（FSRS 演算法）。設了考試時間時，下次複習不會排到考試之後 */
const midnight=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const sched=FSRS.fsrs({enable_fuzz:false,enable_short_term:false,maximum_interval:365});
function plan(key,ok){
  const now=new Date(),o=S.cards[key]?.f,c=o?{...o,due:new Date(o.due),last_review:o.last_review&&new Date(o.last_review)}:FSRS.createEmptyCard(now);
  const f=sched.next(c,now,ok?FSRS.Rating.Good:FSRS.Rating.Again).card,ex=S.exam[key.split("/")[0]];let due=midnight(f.due);
  if(ex>Date.now()&&due>=midnight(ex))due=Math.max(today()+DAY,midnight(ex)-DAY);
  if(ex>Date.now()&&due>=ex)due=today();
  S.cards[key]={f,due};
}
/* q：n 作答次數、f 第一次是否答對、l 最近一次是否答對。again＝同一輪內重做，只更新最近一次 */
function grade(key,ok,again){
  const h=S.q[key];if(h){h.n++;h.l=+ok}else S.q[key]={n:1,f:+ok,l:+ok};
  const t=today();(S.day[t]||=[0,0])[ok?0:1]++;S.log.push([key,Date.now(),+ok]);if(S.log.length>5000)S.log.splice(0,500);
  if(!again)plan(key,ok);window.Cell?.mark(ok);
}

/* 較大的套件用到才載入 */
const loaded={};
const lib=u=>loaded[u]||=new Promise((ok,no)=>{const e=document.createElement("script");if(window.LAZY?.[u]){e.textContent=window.LAZY[u];document.head.append(e);ok()}else{e.src=u;e.onload=ok;e.onerror=()=>{delete loaded[u];no(Error("讀不到 "+u))};document.head.append(e)}});

/* 私人教材包：存在 IndexedDB，不會上傳 */
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open("bs",1);r.onupgradeneeded=()=>r.result.createObjectStore("packs",{keyPath:"name"});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const r=f(d.transaction("packs",m).objectStore("packs"));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})};
let packs=[],IX;
let BASE;
const loadPacks=async()=>{try{packs=await tx("readonly",s=>s.getAll())}catch{packs=[]}
  IX.subjects=[...BASE];packs.forEach(p=>(p.subjects||[]).forEach(s=>{if(!IX.subjects.some(x=>x.id===s.id))IX.subjects.push({en:"",chapters:[],...s})}))};
const get=async(u,json)=>{const r=await fetch(u);if(!r.ok)throw Error("讀不到 "+u);return json?r.json():r.text()};

/* 期中、期末：章節標 exam，科目標 now（預設看哪一段） */
const partOf=s=>{const c=s.chapters.map(x=>x.exam).filter(Boolean);if(!c.length)return "all";const p=S.part[s.id]??s.now??"all";return p==="all"||c.includes(p)?p:"all"};
const inPart=(s,l,p=partOf(s))=>p==="all"?l:l.filter(c=>!c.exam||c.exam===p);
const parts=s=>{const e=[...new Set(s.chapters.map(c=>c.exam).filter(Boolean))].sort((a,b)=>["期中","期末"].indexOf(a)-["期中","期末"].indexOf(b));return e.length?el("div",{class:"seg3",role:"group","aria-label":"考試範圍"},[...e,"all"].map(p=>el("button",{type:"button","aria-pressed":String(partOf(s)===p),onclick(){S.part[s.id]=p;save();route()}},p==="all"?"全部":p))):null};
const scope=s=>el("div",{class:"scope"},parts(s),both(s)?natSwitch():null);
/* 國考題要不要混進平時練習和段考衝刺，由使用者決定（S.natq）。只有國考題的科目一律顯示 */
const both=s=>{const l=chapters(s).filter(c=>c.ready);return l.some(c=>c.nat)&&l.some(c=>!c.nat)};
const natOn=s=>!both(s)||!!S.natq,withNat=(s,l)=>natOn(s)?l:l.filter(c=>!c.nat);
const natSwitch=after=>el("label",{class:"sw"},el("input",{type:"checkbox",role:"switch",checked:!!S.natq,onchange(){S.natq=this.checked;save();(after||route)()}}),el("i",{"aria-hidden":"true"}),el("span",{},"加入國考題"));
const cache={};
const subject=id=>IX.subjects.find(s=>s.id===id);
const packed=(s,c)=>packs.flatMap(p=>p.chapters.filter(x=>x.subject===s&&x.id===c));
function chapters(s){
  const l=s.chapters.map(c=>({...c,ready:c.ready||packed(s.id,c.id).length>0}));
  packs.forEach(p=>p.chapters.forEach(x=>{if(x.subject===s.id&&!l.some(c=>c.id===x.id))l.push({id:x.id,title:x.title||x.id,ready:true})}));
  return l;
}
const usable=q=>!q.void&&!q.fig;
/* any：官方公告多個答案都給分，選到其中一個就算對 */
const right=(q,p)=>q.any?p.length===1&&q.ans.includes(p[0]):p.length===q.ans.length&&p.every(x=>q.ans.includes(x));
const isMulti=q=>q.ans.length>1&&!q.any;
const find=async k=>{const [a,b]=k.split("/");return subject(a)?(await chapter(a,b)).all.find(q=>q.key===k):null};
/* 同一章只抓一次；warm 讓同一科的檔案同時下載，不要一個等一個 */
const chapter=(sid,cid)=>{const k=sid+"/"+cid;return cache[k]||=load(sid,cid).catch(e=>{delete cache[k];throw e})};
const warm=(s,l=chapters(s))=>Promise.all(l.filter(c=>c.ready).map(c=>chapter(s.id,c.id)));
async function load(sid,cid){
  const k=sid+"/"+cid;
  const c=subject(sid)?.chapters.find(c=>c.id===cid),d="data/"+sid+"/";let notes="",qs=[],figs=[],flow=null;
  /* 各科的「一階國考題」和國考區共用同一批題目，紀錄也共用 */
  if(c?.nat){const all=[],hit=q=>(!c.tags||q.tags.some(t=>c.tags.includes(t)))&&(!c.not||!q.tags.some(t=>c.not.includes(t)));for(const n of await warm(subject("nat-1")))all.push(...n.all.filter(q=>q.b===sid&&hit(q)));return {notes:"",all,qs:all.filter(usable),figs:[],cards:[]}}
  if(c?.ready){
    if(c.notes!==false)notes=await get(d+cid+".notes.txt");qs=await get(d+cid+".questions.json",1);if(c.flow)flow=await get(d+cid+".flow.json",1);
    for(const f of c.figures||[]){const j=await get(d+f+".figure.json",1);j.id=f;if(j.image.endsWith(".svg"))j.svg=await get(d+j.image);else j.image=d+j.image;figs.push(j)}
  }
  const own=packed(sid,cid).filter(p=>p.notes);if(own.length)notes=own.map(p=>p.notes).join("\n\n---\n\n");
  for(const p of packed(sid,cid)){qs=qs.concat(p.questions||[]);figs=figs.concat(p.figures||[])}
  qs=qs.map(q=>({options:[],...q,key:k+"/"+q.id,ans:[].concat(q.answer??[])}));
  return {notes,flow,all:qs,qs:qs.filter(usable),figs,cards:cards(k,notes)};
}
const allReady=()=>IX.subjects.flatMap(s=>chapters(s).filter(c=>c.ready&&!c.nat).map(c=>({s,c})));
const due=()=>Object.keys(S.cards).filter(k=>S.cards[k].due<=today());
function badge(){const n=due().length,e=$("#due");if(e)e.textContent=n||""}

const html=(h,svg)=>DOMPurify.sanitize(h,svg?{USE_PROFILES:{svg:true}}:{});
function md(t){
  const d=el("div",{class:"md"});
  d.innerHTML=html(marked.parse(t.replace(/==(.+?)==/g,"<mark>$1</mark>")).replace(/【([^】\n]{2,6})】/g,(m,w)=>`<span class="k ${/必背|高頻/.test(w)?"r":/必懂|臨床/.test(w)?"b":""}">${w}</span>`));
  d.querySelectorAll("table").forEach(t=>{const w=el("div",{class:"tw",tabindex:"0",role:"region","aria-label":"表格，可左右捲動"});t.replaceWith(w);w.append(t)});
  return d;
}

/* 記憶卡：重點裡標了【】又有 ==遮住的字== 的那一行，自動變成一張卡 */
const hash=t=>{let h=5381;for(const c of t)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const cards=(k,notes)=>notes.split("\n").filter(l=>/【[^】]+】/.test(l)&&/==.+?==/.test(l)).map(l=>({key:k+"/#"+hash(l),text:l.replace(/^[\s>*-]+/,"")}));

/* 逐題快攻：立刻看答案，錯的隔幾題再出現，直到補對 2 次 */
function drill(items,done){
  const box=el("section",{class:"drill"}),q=items.map(x=>({...x,need:1})),total=q.length,first={ok:0,n:0},t0=Date.now();let cleared=0,hit=0,miss=0;
  const back=(it,ok)=>{
    if(it.seen==null){it.seen=ok;first.n++;first.ok+=ok}
    if(!ok)it.need=2;else it.need--;
    if(it.need>0)q.splice(Math.min(ok?6:3,q.length),0,it);else cleared++;
  };
  let keys=()=>{};
  const onkey=e=>{if(!box.isConnected){removeEventListener("keydown",onkey);return}if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.metaKey||e.ctrlKey)return;keys(e)};
  addEventListener("keydown",onkey);
  function next(){
    if(!q.length){removeEventListener("keydown",onkey);box.replaceChildren(el("p",{class:"big"},`完成 ${total} 項，第一次就對 ${first.ok} 項。`),window.Cell?.score(first.ok/Math.max(1,first.n))||"");save();done?.(first);return}
    const it=q.shift(),clock=el("span",{class:"mut"}),score=el("span",{},"");
    const tick=()=>{const n=Math.floor((Date.now()-t0)/1e3);clock.textContent=Math.floor(n/60)+":"+String(n%60).padStart(2,"0");if(clock.isConnected)setTimeout(tick,1e3)};
    const tally=()=>score.replaceChildren(el("b",{class:"g","aria-label":"答對 "+hit},"✓ "+hit)," ",el("b",{class:"b","aria-label":"答錯 "+miss},"✗ "+miss));
    const bar=el("div",{class:"meter"},el("div",{class:"row"},el("span",{class:"mut"},`已過關 ${cleared} / ${total}`+(it.seen===false?"，再試一次":"")),el("span",{class:"row"},score,clock)),
      el("div",{class:"segs","aria-hidden":"true"},total<=40?Array.from({length:total},(_,i)=>el("i",{class:i<cleared?"on":i===cleared?"now":null})):el("i",{class:"on",style:`flex:0 0 ${cleared/total*100}%`})));
    tally();setTimeout(tick);
    const out=el("div",{"aria-live":"polite"});
    if(it.card){
      const face=h=>{const d=el("div",{class:"flash md"});d.innerHTML=html(marked.parseInline(it.card.text.replace(/【([^】]+)】/g,"").replace(/==(.+?)==/g,h)));return d};
      const show=el("button",{class:"pri",onclick:open},"看答案",kbd("空白鍵"));
      box.replaceChildren(bar,face('<span class="hole">？</span>'),el("div",{class:"tabs"},show));
      keys=e=>{if(e.key===" "){e.preventDefault();open()}};
      function open(){
        const rate=ok=>{ok?hit++:miss++;if(it.seen==null)plan(it.card.key,ok);back(it,ok);save();next()};
        const g=el("button",{class:"pri",onclick:()=>rate(true)},"記得",kbd("2"));
        box.replaceChildren(bar,face("<mark>$1</mark>"),el("div",{class:"tabs"},el("button",{onclick:()=>rate(false)},"忘了",kbd("1")),g));g.focus();
        keys=e=>{if(e.key==="1")rate(false);if(e.key==="2")rate(true)};
      }
      return;
    }
    const x=it.q,multi=isMulti(x),sel=new Set();
    if(x.accept)return typed(it,x,bar);if(it.flip)return flip(it,x,bar);
    const opts=x.options.map((o,i)=>el("button",{class:"ans","aria-pressed":multi?"false":null,onclick:()=>{if(multi){sel.has(i)?sel.delete(i):sel.add(i);opts[i].setAttribute("aria-pressed",String(sel.has(i)))}else{sel.add(i);check()}}},el("span",{class:"ltr"},"ABCDEFGH"[i]),el("span",{},opt(x,i))));
    const conf=multi?el("button",{class:"pri",onclick:()=>sel.size&&check()},"確認"):null;
    const fav=el("button",{class:"fav","aria-pressed":String(!!S.fav[x.key]),onclick(){S.fav[x.key]?delete S.fav[x.key]:S.fav[x.key]=1;save();this.setAttribute("aria-pressed",String(!!S.fav[x.key]));this.textContent=S.fav[x.key]?"★ 已收藏":"☆ 收藏"}},S.fav[x.key]?"★ 已收藏":"☆ 收藏");
    box.replaceChildren(bar,el("div",{class:"qcard"},el("div",{class:"meta"},x.source?el("span",{class:isPast(x)?"tagp":null},isNat(x)?x.source:isPast(x)?"考古":x.source):null,x.rep?.length?el("span",{class:"tagr"},x.slide?"114 期末考過":`出現 ${x.rep.length+1} 次`):null,(x.tags||[]).slice(0,1).map(t=>el("span",{},t)),fav,zhbtn(x)),
      el("p",{class:"stem"},x.stem+(multi?"（複選）":""),zhq(x)),x.image?el("img",{src:x.image,alt:"題目附圖",style:"max-width:100%"}):"",...opts,conf||"",out));
    keys=e=>{const i=Math.max("1234567".indexOf(e.key),"abcdefg".indexOf(e.key.toLowerCase()));if(i>=0&&opts[i]){e.preventDefault();opts[i].click()}else if(e.key==="Enter"&&multi&&sel.size){e.preventDefault();check()}};
    function check(){
      const ok=right(x,[...sel]);
      opts.forEach((b,i)=>{b.disabled=true;b.removeAttribute("aria-pressed");if(x.ans.includes(i))b.classList.add("ok");else if(sel.has(i))b.classList.add("no")});conf?.remove();
      ok?hit++:miss++;tally();grade(x.key,ok,it.seen!=null);back(it,ok);save();
      const n=el("button",{class:"pri",onclick:next},"下一題",kbd("Enter"));
      out.replaceChildren(window.Cell?.side(ok)||"",explain(x,ok),n,report(x));n.focus();keys=()=>{};
    }
  }
  /* 翻卡：自己判斷會不會 */
  function flip(it,x,bar){
    const card=(...c)=>el("div",{class:"qcard"},el("div",{class:"meta"},el("span",{class:isPast(x)?"tagp":null},isNat(x)?"國考":isPast(x)?"考古":x.source||"練習"),(x.tags||[]).map(t=>el("span",{},t)),zhbtn(x)),el("p",{class:"stem"},x.stem,zhq(x)),...c);
    const list=show=>el("ol",{class:"flat"},x.options.map((o,i)=>el("li",{class:show&&x.ans.includes(i)?"ok":null},el("span",{class:"ltr"},"ABCDEFGH"[i]),el("span",{},opt(x,i)))));
    const open=()=>{const rate=ok=>{ok?hit++:miss++;if(it.seen==null)plan(x.key,ok);back(it,ok);save();next()},g=el("button",{class:"pri",onclick:()=>rate(true)},"會",kbd("2"));
      box.replaceChildren(bar,card(list(true),explain(x,true,true)),el("div",{class:"tabs"},el("button",{onclick:()=>rate(false)},"不熟",kbd("1")),g));g.focus();keys=e=>{if(e.key==="1")rate(false);if(e.key==="2")rate(true)}};
    box.replaceChildren(bar,card(list(false)),el("div",{class:"tabs"},el("button",{class:"pri",onclick:open},"翻面",kbd("空白鍵"))));keys=e=>{if(e.key===" "){e.preventDefault();open()}};
  }
  /* 輸入答案：跑台、認圖用。不計大小寫、空白和標點 */
  function typed(it,x,bar){
    const nz=t=>t.toLowerCase().replace(/[\s.,()（）·・-]/g,""),inp=el("input",{type:"text",id:"ty",autocomplete:"off",spellcheck:"false"}),out=el("div",{"aria-live":"polite"});
    const end=(ok,first)=>{ok?hit++:miss++;tally();grade(x.key,ok,it.seen!=null);back(it,ok);save()};
    box.replaceChildren(bar,el("div",{class:"qcard"},el("p",{class:"stem"},x.stem),x.image?el("img",{src:x.image,alt:"題目附圖",style:"max-width:100%"}):"",el("form",{onsubmit(e){e.preventDefault();if(!inp.value.trim())return;const ok=x.accept.some(a=>nz(a)===nz(inp.value));inp.disabled=true;
      const n=el("button",{class:"pri",type:"button",onclick(){end(ok);next()}},"下一題");out.replaceChildren(el("div",{class:"ex"},inl("p",(ok?"答對。":"正確答案："+x.accept[0]+"。")+(x.explain||"")),...extra(x)),el("div",{class:"tabs"},n,ok?null:el("button",{type:"button",onclick(){end(true);next()}},"我其實答對了")));n.focus()}},el("label",{for:"ty"},"輸入名稱"),inp,el("button",{class:"pri"},"送出")),out));
    keys=()=>{};inp.focus();
  }
  next();return box;
}
/* 英文題的中文對照。預設顯示，按「隱藏中文」可以關掉 */
const zhq=x=>x.zh?el("span",{class:"zh"},x.zh):"",opt=(x,i)=>[x.options[i],x.ozh?.[i]?el("span",{class:"zh"},x.ozh[i]):""];
const zhbtn=x=>x.zh?el("button",{class:"fav zht",type:"button",onclick(){S.nozh=!S.nozh;save();zhset()}},S.nozh?"顯示中文":"隱藏中文"):null;
const zhset=()=>{document.documentElement.classList.toggle("nozh",!!S.nozh);document.querySelectorAll(".zht").forEach(b=>b.textContent=S.nozh?"顯示中文":"隱藏中文")};zhset();
const inl=(tag,t)=>{const e=el(tag,{});e.innerHTML=html(marked.parseInline(t));return e};
const extra=x=>[x.note?inl("p","**校對備註：**"+x.note):null,x.rep?.length?el("p",{class:"rep2"},"也出現在："+x.rep.join("、")):null,x.source?el("p",{class:"mut"},`${x.source}${x.num?` 第 ${x.num} 題`:""}`):null];
const explain=(x,ok,plain)=>el("div",{class:"ex"},inl("p",(plain?"":ok?"答對。":"答錯，")+(ok&&!plain?"":"正解 "+x.ans.map(i=>"ABCDEFGH"[i]).join(x.any?" 或 ":"、")+"。")+(x.any?(isNat(x)?"官方公告這些答案都給分。":"這幾個答案都算對。"):"")+(x.explain||(isNat(x)?"這題還沒有詳解。":""))),...extra(x));
const report=x=>x.key.startsWith("nat-1/")?el("a",{class:"rep",target:"_blank",rel:"noopener",href:"https://github.com/johnson0709-maker/67Hour/issues/new?title="+encodeURIComponent("題目回報 "+x.key)},"回報這題"):"";

/* 選擇題：整組作答後一次批改 */
function quiz(qs,after,fin){
  qs=qs.filter(q=>!q.accept);
  const box=el("div"),msg=el("p",{class:"msg","aria-live":"polite"},"已作答 0 / "+qs.length);let done=false;
  const picked=i=>[...box.querySelectorAll(`input[name=q${i}]:checked`)].map(x=>+x.value);
  qs.forEach((q,i)=>{
    const multi=isMulti(q);
    box.append(el("fieldset",{},el("legend",{},`${i+1}. ${q.stem}`+(multi?"（複選）":""),zhq(q)),
      q.image?el("img",{src:q.image,alt:"題目附圖",style:"max-width:100%"}):null,
      q.options.map((o,k)=>el("label",{class:"opt"},el("input",{type:multi?"checkbox":"radio",name:"q"+i,value:k}),el("span",{class:"ltr"},"ABCDEFGH"[k]),el("span",{},opt(q,k)))),
      el("div",{class:"ex",hidden:true})));
  });
  box.onchange=()=>{if(!done){msg.className="msg";msg.textContent=`已作答 ${qs.filter((_,i)=>picked(i).length).length} / ${qs.length}`}};
  const go=el("button",{class:"pri",onclick(){
    if(done){route();return}
    const miss=qs.map((_,i)=>i).filter(i=>!picked(i).length);
    if(miss.length){msg.className="msg err";msg.textContent="還沒作答：第 "+miss.map(i=>i+1).join("、")+" 題";box.children[miss[0]].scrollIntoView({block:"center"});return}
    done=true;let good=0;const weak={};
    qs.forEach((q,i)=>{
      const p=picked(i),ok=right(q,p),f=box.children[i],o=f.querySelectorAll(".opt");
      ok?good++:(q.tags||[]).forEach(t=>weak[t]=(weak[t]||0)+1);
      p.forEach(x=>{if(!q.ans.includes(x))o[x].classList.add("no")});q.ans.forEach(x=>o[x].classList.add("ok"));
      f.querySelectorAll("input").forEach(x=>x.disabled=true);
      const e=f.querySelector(".ex");e.hidden=false;e.replaceChildren(...explain(q,ok).childNodes);
      grade(q.key,ok);
    });
    const w=Object.entries(weak).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
    msg.textContent=`答對 ${good} / ${qs.length}（${Math.round(good/qs.length*100)}%）`+(w.length?"。待補強："+w.join("、"):"");const qp=window.Cell?.score(good/qs.length);if(qp)f0(msg,qp);
    go.textContent=after?"下一步":"重新作答";save();fin?.();if(after)go.onclick=()=>after(good);
  }},"交卷批改");
  return [box,el("div",{class:"stick"},go,msg)];
}

/* 圖像標籤：逐一翻開，或四選一測驗 */
function figure(f,done){
  const wrap=el("div",{class:"fig"}),key=el("ol",{class:"key"}),msg=el("p",{class:"msg","aria-live":"polite"}),ask=el("div",{class:"tabs"});
  if(f.svg)wrap.innerHTML=html(f.svg,1);else wrap.append(el("img",{src:f.image,alt:f.title}));
  const dots=f.labels.map((l,i)=>el("button",{class:"lab",style:`left:${+l.x}%;top:${+l.y}%`,"aria-label":"標籤 "+(i+1),onclick:()=>show(i)},""+(i+1)));
  const names=f.labels.map((l,i)=>el("button",{onclick:()=>show(i)},"翻開"));
  wrap.append(...dots);key.append(...names.map((n,i)=>el("li",{},`${i+1}. `,n)));
  const show=i=>{names[i].replaceWith(el("span",{},f.labels[i].text));dots[i].classList.add("on")};
  let all=false;
  const reset=()=>{const n=figure(f,done);out.replaceWith(n)};
  function test(){
    const order=f.labels.map((_,i)=>i).sort(()=>Math.random()-.5);let n=0,good=0;key.hidden=true;bar.hidden=true;dots.forEach(d=>{d.className="lab";d.onclick=null});
    const next=()=>{
      ask.replaceChildren();
      if(n===order.length){done?.();msg.textContent=`答對 ${good} / ${order.length}。綠色為答對，紅色為答錯。`;ask.append(el("button",{onclick:reset},"再來一次"));return}
      const i=order[n];dots[i].classList.add("on");msg.textContent=`第 ${n+1} / ${order.length} 題：標籤 ${i+1} 是什麼？`;
      const o=[i,...order.filter(x=>x!==i).sort(()=>Math.random()-.5).slice(0,3)].sort(()=>Math.random()-.5);
      ask.append(...o.map(k=>el("button",{onclick(){
        const ok=k===i;good+=ok;dots[i].className="lab "+(ok?"good":"bad");n++;
        if(ok)next();else{ask.replaceChildren(el("button",{class:"pri",onclick:next},"下一題"));msg.textContent=`答錯。標籤 ${i+1} 是「${f.labels[i].text}」。`}
      }},f.labels[k].text)));
    };next();
  }
  const bar=el("div",{class:"tabs"},el("button",{onclick(){all?reset():f.labels.forEach((_,i)=>show(i));all=true;this.textContent="全部遮住"}},"全部翻開"),el("button",{class:"pri",onclick:test},"四選一測驗"));
  const out=el("section",{},el("h2",{},f.title),f.note?el("p",{class:"mut"},f.note):null,bar,el("div",{class:"figw",tabindex:"0",role:"region","aria-label":f.title+"，可左右捲動"},wrap),msg,ask,key);
  return out;
}

/* 實力表 */
const MIN=20;
const questions=async(s,raw)=>{const cs=raw?chapters(s):withNat(s,chapters(s));await warm(s,cs);const r=[];for(const c of cs)if(c.ready)r.push(...(await chapter(s.id,c.id)).qs);return r};
function score(qs){const h=qs.map(q=>S.q[q.key]).filter(Boolean),sum=k=>h.reduce((n,x)=>n+x[k],0);
  return {total:qs.length,done:h.length,first:h.length?Math.round(sum("f")/h.length*100):null,now:qs.length?Math.round(sum("l")/qs.length*100):null}}
const level=x=>!x.done?["","未測"]:x.done<MIN?["","題數不足"]:x.first>=80?["g","穩固"]:x.first>=60?["y","尚可"]:["r","待補"];
function table(name,rows,all){
  const cells=(x,rd)=>{const [c,w]=level(x);return [
    el("td",{},x.total?`${x.done} / ${x.total}`:"—"),el("td",{},x.first==null?"—":x.first+"%"),
    el("td",{class:"bar"},x.total?[el("span",{class:"track","aria-hidden":"true"},el("i",{style:`width:${x.now}%`})),x.now+"%"]:"—"),
    el("td",{},el("span",{class:"lv0 "+c},x.total?w:rd?"只有重點":"待加教材"))]};
  return el("div",{class:"tw"},el("table",{class:"power"},
    el("thead",{},el("tr",{},[name,"已做","首答正確率","目前掌握","判讀"].map(h=>el("th",{scope:"col"},h)))),
    el("tbody",{},rows.map(r=>el("tr",{class:r[2].length||r[3]?null:"none"},el("th",{scope:"row"},el("a",{href:r[0]},r[1])),cells(score(r[2]),r[3])))),
    el("tfoot",{},el("tr",{},el("th",{scope:"row"},"合計"),cells(score(all))))));
}
function weakest(qs){
  const t={};qs.forEach(q=>{const h=S.q[q.key];if(h)(q.tags||[]).forEach(k=>{t[k]=t[k]||[0,0];t[k][0]+=h.l;t[k][1]++})});
  const l=Object.entries(t).filter(x=>x[1][0]<x[1][1]).sort((a,b)=>(b[1][1]-b[1][0])-(a[1][1]-a[1][0])||a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,5);
  return l.length?el("section",{},el("h2",{},"先補這些主題"),el("ol",{class:"weak"},l.map(([k,[g,n]])=>el("li",{},k,el("span",{class:"mut"},`目前答對 ${g} / ${n}`))))):null;
}
const legend=()=>el("details",{},el("summary",{},"這些數字怎麼算"),el("ul",{},
  el("li",{},"首答正確率：每題只算第一次作答。重做背到答案不會讓它變高，最接近真實考試表現。"),
  el("li",{},"目前掌握：最近一次答對的題數 ÷ 全部題數。還沒做的題目算不會。"),
  el("li",{},`判讀看首答正確率：80% 以上穩固、60–79% 尚可、低於 60% 待補。做滿 ${MIN} 題才判讀。門檻是本站自訂，不是學校的及格標準。`),
  el("li",{},"只計選擇題，圖像測驗不計分。")));

/* 雲端共筆來源：連結放在私人教材包，不放在公開網站 */
function sources(s){
  const l=packs.flatMap(p=>p.sources||[]).filter(x=>x.subject===s.id&&/^https:\/\/(drive|docs)\.google\.com\//.test(x.url));
  return l.length?el("section",{},el("h2",{},"雲端共筆"),el("ul",{class:"rows"},l.map(x=>el("li",{},el("a",{href:x.url,target:"_blank",rel:"noopener"},el("span",{},x.title),el("small",{},x.note||"")))))):null;
}

/* Spotify：播放器放在 main 外面，換頁不會中斷 */
const LIST=[["讀書音樂 心流模式","playlist/7HuoblfB8VvciXPsWr7O2k"],["治癒系讀書 BGM","playlist/1T7WUlnGIJMH9FKXFYa3ii"],["純音樂（讀書用）","playlist/1cTVbnbKtpTLGQl7htg3jD"],["流行鋼琴輕音樂","playlist/1GBY81SEdp1ZzFdh0OEsyz"]];
const spot=u=>{const m=/^\s*(?:https:\/\/open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{22})(?:[?#]\S*)?\s*$/.exec(u);return m&&m[1]+"/"+m[2]};
function music(){
  const box=$("#music"),btn=$("#mbtn");
  if(!box.childElementCount){
    const frame=el("div"),list=el("div",{class:"tabs"}),err=el("p",{class:"err","aria-live":"polite"});
    const inp=el("input",{type:"text",id:"mu",placeholder:"https://open.spotify.com/playlist/…",oninput(){err.textContent=""}});
    const items=()=>S.music||LIST;
    const play=x=>frame.replaceChildren(el("iframe",{title:"Spotify 播放器："+x[0],src:"https://open.spotify.com/embed/"+x[1],height:152,allow:"autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture",loading:"lazy"}));
    const draw=()=>list.replaceChildren(...items().map((x,i)=>el("span",{class:"chip"},el("button",{onclick:()=>play(x)},x[0]),el("button",{"aria-label":"移除 "+x[0],onclick(){S.music=items().filter((_,k)=>k!==i);save();draw()}},"×"))));
    const nm=el("input",{type:"text",id:"mn",placeholder:"例如：考前衝刺"});
    box.append(el("div",{class:"mh"},el("b",{},"Spotify"),el("button",{onclick:()=>toggle(false)},"收合")),frame,list,
      el("details",{},el("summary",{},"加入我的歌單"),el("form",{onsubmit(e){e.preventDefault();const u=spot(inp.value);if(!u){err.textContent="請貼上 Spotify 的歌單、專輯或歌曲連結（open.spotify.com 開頭）。";return}const x=[nm.value.trim()||"我的歌單",u];S.music=[...items(),x];save();draw();play(x);inp.value=nm.value=""}},
        el("label",{for:"mu"},"Spotify 連結"),inp,el("label",{for:"mn"},"顯示名稱"),nm,err,el("button",{class:"pri"},"加入並播放"))));
    draw();play(items()[0]||LIST[0]);
  }
  toggle(box.hidden);
  function toggle(on){box.hidden=!on;btn.setAttribute("aria-expanded",String(on));if(!on)btn.focus()}
}

/* 自己畫的線條圖示 */
const PATH={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',"":'<path d="M4 5.5c3-1 5.500-.5 8 1.500 2.500-2 5-2.500 8-1.500v13c-3-1-5.500-.5-8 1.500-2.500-2-5-2.500-8-1.500z"/><path d="M12 7v13"/>',practice:'<path d="m5 19 1-4L16.500 4.500l3 3L9 18z"/><path d="M13 20h7"/>',review:'<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400"/><path d="M4 4v4h4"/><path d="M12 8v4.500l3 1.500"/>',exam:'<circle cx="12" cy="13.500" r="7"/><path d="M12 10v3.500l2.500 1.500M10 3h4"/>',power:'<path d="M5 20v-6M12 20V5M19 20v-9"/>',hot:'<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1.500 2 2 2 .5-3-.5-5 1-8.500z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>',moon:'<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>',music:'<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'};
const ICON=n=>{const s=el("span",{class:"ic","aria-hidden":"true"});s.innerHTML=`<svg viewBox="0 0 24 24">${PATH[n]}</svg>`;return s};
/* 兩個模式：calm 平時（一章一章讀完整）、sprint 衝刺（只看考點） */
const NAV={calm:[["#/","學習"],["#/practice","練習"],["#/review","複習"],["#/exam","模擬考"],["#/power","實力"]],sprint:[["#/","衝刺"],["#/hot","高頻"],["#/practice","練習"],["#/exam","模擬考"],["#/power","實力"]]};
const sysDark=matchMedia("(prefers-color-scheme:dark)");
const dark=()=>S.theme==="auto"?sysDark.matches:S.theme==="dark";
function mode(m){
  if(m){S.mode=m;save()}
  const D=document.documentElement.dataset;D.mode=S.mode;D.theme=dark()?"dark":"light";
  const th=$("#theme");th.hidden=S.mode==="sprint";th.replaceChildren(ICON(dark()?"sun":"moon"));th.title=dark()?"切換成淺色":"切換成深色";th.setAttribute("aria-label",th.title);
  $('meta[name=theme-color]')?.setAttribute("content",S.mode==="sprint"?"#0d0d0f":dark()?"#111a1d":"#f6f8f8");
  $("#links").replaceChildren(...NAV[S.mode].map(([h,t])=>el("a",{href:h},ICON(h.slice(2)),el("span",{class:"lb"},t),h==="#/review"?el("span",{id:"due"}):null)));
  document.querySelectorAll("#mode button").forEach(b=>b.setAttribute("aria-pressed",String(b.value===S.mode)));badge();
}

/* 平時模式：每章五步 */
const STEP=[["read","讀重點",""],["flow","看圖解","/flow"],["cards","必背卡","/cards"],["fig","認圖","/fig"],["quiz","做題","/quiz"]];
const stepsOf=d=>STEP.filter(([k])=>k==="read"?d.notes:k==="flow"?d.flow:k==="cards"?d.cards.length:k==="fig"?d.figs.length:d.qs.length);
const mark=(k,step)=>{(S.step[k]||={})[step]=Date.now();save()};
const ticks=(k,d)=>el("ol",{class:"path"},stepsOf(d).map(([id,t,u])=>{const ok=S.step[k]?.[id];return el("li",{class:ok?"done":null},el("a",{href:"#/"+k+u},t,ok?el("span",{class:"sr"},"（已完成）"):null))}));

/* 最近 14 天做題量 */
function activity(){
  const d=Array.from({length:14},(_,i)=>{const t=midnight(today()-(13-i)*DAY+DAY/2),x=S.day[t]||[0,0];return{t,n:x[0]+x[1],g:x[0]}}),mx=Math.max(10,...d.map(x=>x.n)),sum=d.reduce((a,x)=>a+x.n,0);
  let run=0;for(let i=13;i>=0;i--){if(d[i].n)run++;else if(i<13)break}
  return sum?el("section",{},el("h2",{},"最近 14 天"),el("p",{class:"mut"},`共作答 ${sum} 次`+(run>1?`，連續 ${run} 天`:"")),el("ol",{class:"days"},d.map(x=>{const m=new Date(x.t);return el("li",{title:`${m.getMonth()+1}/${m.getDate()}：${x.n} 次，答對 ${x.g}`},el("i",{style:`height:${x.n?Math.max(8,x.n/mx*100):3}%`,class:x.n?"on":null}),el("small",{},""+m.getDate()),el("span",{class:"sr"},`${x.n} 次`))}))):null;
}
/* 科目頁的數字與捷徑 */
function stats(cs,qs){const x=score(qs),m=cs.filter(c=>!c.nat);return el("dl",{class:"nums"},[[qs.length,"題目"],[m.filter(c=>c.ready).length+" / "+m.length,"章節"],[x.done,"已做"],[x.first==null?"—":x.first+"%","首答正確率"]].map(([n,t])=>el("div",{},el("dt",{},t),el("dd",{},""+n))))}
async function shortcuts(s,qs){
  let next=null;for(const c of chapters(s))if(c.ready&&!c.nat&&c.notes!==false){const k=s.id+"/"+c.id,m=stepsOf(await chapter(s.id,c.id)).find(([id])=>!S.step[k]?.[id]);if(m){next={c,k,m};break}}
  const top=topics(qs)[0],fav=qs.filter(q=>S.fav[q.key]).length,card=(cls,h,t,d,go)=>el("a",{class:"sc "+cls,href:h},el("small",{},t),el("b",{},d),el("span",{},go));
  return el("div",{class:"scs"},next?card("main","#/"+next.k+next.m[2],"接著讀",next.c.title,"下一步："+next.m[1]):null,
    qs.length?card("","#/mix/"+s.id,"暖身",`隨機 ${Math.min(20,qs.length)} 題`,"考古優先，各主題輪流"):null,
    top?card("","#/weak/"+s.id,"優先補強",top.k,`考古 ${top.past} 題，`+(top.done?`目前答對 ${top.good} / ${top.done}`:"還沒測過")):null,
    fav?card("","#/fav/"+s.id,"收藏",`${fav} 題`,"考前再看一次"):null);
}
const SETS={slide:q=>q.slide,rep:q=>q.rep?.length&&!q.slide,f114:q=>/114 期末/.test(q.source||""),y114:q=>/今年期中/.test(q.source||""),y113:q=>/113 級期中/.test(q.source||""),em:q=>/114 (級|學年)期中考古/.test(q.source||""),ef:q=>/114 (級|學年)期末考古/.test(q.source||"")};
const sets=(s,qs)=>{const l=(s.sets||[]).map(t=>[t,qs.filter(SETS[t.key]||(()=>0))]).filter(x=>x[1].length);if(!l.length)return null;
  return el("section",{},el("h2",{},"考前先做這幾組"),el("div",{class:"scs"},l.map(([t,q])=>{const d=q.filter(x=>S.q[x.key]).length,g=q.filter(x=>S.q[x.key]?.l).length;return el("a",{class:"sc",href:`#/set/${s.id}/${t.key}`},el("small",{},t.title),el("b",{},`${q.length} 題`),el("span",{},t.note),el("span",{},d?`做過 ${d} 題，最近答對 ${g} 題`:"還沒做過"))})))};
const tools=(s,has)=>el("div",{class:"tabs"},el("a",{class:"btn",href:"#/practice/"+s.id},"篩選練習"),el("a",{class:"btn",href:"#/analysis/"+s.id},"考題分析"),has?el("a",{class:"btn",href:"#/sheet/"+s.id},"速記表"):null,el("a",{class:"btn",href:"#/roots"},"字根表"),el("a",{class:"btn",href:"#/exam/"+s.id},"模擬考"));
const SORT={order:"課程順序",count:"題目數",weak:"待加強"};
const sorter=()=>el("div",{class:"tabs terms",role:"group","aria-label":"章節排序"},Object.entries(SORT).map(([k,t])=>el("button",{"aria-pressed":String(S.sort===k),onclick(){S.sort=k;save();route()}},t)));

/* 衝刺模式的重點：只留標了【】的行，加上比較表 */
function condense(notes){
  const pick=[],lines=notes.split("\n");let head="",tbl=[];
  const flush=()=>{if(tbl.length>2)pick.push("### "+head+"\n\n"+tbl.join("\n"));tbl=[]};
  for(const l of lines){if(/^#+ /.test(l)){flush();head=l.replace(/^#+ /,"")}else if(/^\|/.test(l))tbl.push(l);else{flush();if(/^\s*(?:[-*>]\s*)?【/.test(l))pick.push(l.replace(/^[\s>*-]+/,""))}}
  flush();const o=l=>/^【必背/.test(l)?0:/^【高頻/.test(l)?1:/^【必懂/.test(l)?2:/^【易錯/.test(l)?3:/^###/.test(l)?5:4;
  return pick.map((l,i)=>[o(l),i,l]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]).join("\n\n");
}

/* 衝刺：摸底 → 必背 → 弱點 → 模擬 */
const isNat=q=>/國考/.test(q.source||""),isPast=q=>/考古|記題|國考|歷屆/.test(q.source||"");
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)));
function topics(qs){
  const t={};qs.forEach(q=>(q.tags||[]).forEach(k=>{const x=t[k]||=({k,past:0,n:0,good:0,done:0});x.n++;x.past+=isPast(q);const h=S.q[q.key];if(h){x.done++;x.good+=h.l}}));
  const l=Object.values(t);l.forEach(x=>x.score=(x.past+.5)*(1-(x.good+1)/(x.done+2)));
  return l.sort((a,b)=>(a.k==="綜合")-(b.k==="綜合")||b.score-a.score);
}
async function bank(sid,part="all",raw){const s=subject(sid),qs=[],cs=[],ch=inPart(s,raw?chapters(s):withNat(s,chapters(s)),part);await warm(s,ch);for(const c of ch)if(c.ready){const d=await chapter(sid,c.id);qs.push(...d.qs);cs.push(...d.cards)}return{s,qs,cs}}
/* 每個主題輪流抽，避免整組都考同一塊；考古優先 */
function spread(qs,n){
  const g={};shuffle(qs).sort((a,b)=>isPast(b)-isPast(a)||(b.rep?.length||0)-(a.rep?.length||0)).forEach(q=>(g[q.tags?.[0]||"其他"]||=[]).push(q));
  const l=shuffle(Object.values(g)),out=[];while(out.length<n&&l.some(x=>x.length))for(const x of l)if(x.length&&out.length<n)out.push(x.shift());return shuffle(out);
}
const left=ms=>{const m=Math.max(0,Math.ceil(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60);return (d?d+" 天 ":"")+(h?h+" 小時 ":"")+(d?"":m%60+" 分")};
/* 公告範圍：衝刺和模擬考共用 mocks 的 sections */
const mocksOf=sid=>packs.flatMap(p=>p.mocks||[]).concat(IX.mocks||[]).filter(m=>m.subject===sid);
const inSec=(sid,x)=>q=>(!x.chapters||x.chapters.some(c=>c==="nat"?isNat(q):q.key.startsWith(sid+"/"+c+"/")))&&(!x.tags||x.tags.some(t=>(q.tags||[]).includes(t)));
async function starter(){
  const ready=IX.subjects.filter(s=>chapters(s).some(c=>c.ready)),qn={};for(const s of ready)qn[s.id]=(await questions(s)).length;
  const can=ready.filter(s=>qn[s.id]);if(!can.length)return el("p",{},"還沒有題目可以衝刺。",el("a",{href:"#/data"},"匯入教材包"));
  let mins=60;const c=S.cram;
  const pick=el("select",{id:"cs",onchange:fill},can.map(s=>el("option",{value:s.id},`${s.title}（${qn[s.id]} 題）`)));
  const ex=el("input",{type:"datetime-local",id:"ce"}),pad=n=>String(n).padStart(2,"0");
  function fill(){const t=S.exam[pick.value],d=new Date(t);ex.value=t>Date.now()?`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`:""}
  const sc=el("select",{id:"cr"}),scf=el("div",{class:"fld"},el("label",{for:"cr"},"範圍"),sc);
  function scopes(){const l=mocksOf(pick.value);scf.hidden=!l.length;const pt=[...new Set(subject(pick.value).chapters.map(c=>c.exam).filter(Boolean))].filter(p=>!l.some(m=>m.part===p));scf.hidden=!l.length&&!pt.length;sc.replaceChildren(...l.map(m=>el("option",{value:m.title},"只衝："+m.title)),...pt.map(p=>el("option",{value:p},"只衝："+p)),el("option",{value:""},"整科"))}
  const sw=el("div",{class:"fld"},natSwitch(async()=>{for(const o of pick.options)o.textContent=`${subject(o.value).title}（${(await questions(subject(o.value))).length} 題）`}),el("p",{class:"mut"},"關掉就只用學校考古和本站題目，準備段考建議關掉。")),nat=()=>sw.hidden=!both(subject(pick.value));
  pick.addEventListener("change",scopes);pick.addEventListener("change",nat);scopes();fill();nat();
  const times=[30,60,120,180].map(m=>el("button",{type:"button","aria-pressed":String(m===mins),onclick(){mins=m;times.forEach(b=>b.setAttribute("aria-pressed",String(b===this)))}},m<60?m+" 分":m/60+" 小時"));
  return el("section",{class:"start"},
    c?el("p",{},el("a",{class:"btn hot",href:"#/cram"},`繼續：${subject(c.sid)?.title||"衝刺"}，第 ${c.stage+1} / 4 步`)):null,
    el("form",{onsubmit(e){e.preventDefault();const t=ex.value?new Date(ex.value).getTime():0;if(t)S.exam[pick.value]=t;else delete S.exam[pick.value];S.cram={sid:pick.value,scope:sc.value,mins,start:Date.now(),stage:0,used:[]};save();if(location.hash==="#/cram")route();else location.hash="#/cram"}},
      el("div",{class:"fld"},el("label",{for:"cs"},"科目"),pick),scf,sw,
      el("div",{class:"fld",role:"group","aria-label":"可用時間"},el("span",{},"這次能讀多久"),el("div",{class:"tabs"},times)),
      el("div",{class:"fld"},el("label",{for:"ce"},"考試時間（選填）"),ex),
      el("button",{class:"pri go"},"開始衝刺")));
}
const STAGE=[["摸底",.15],["必背",.35],["弱點",.35],["模擬",.15]];
async function cram(){
  const c=S.cram;if(!c||!subject(c.sid)){return [el("h1",{},"衝刺"),await starter()]}
  const sm=c.scope&&mocksOf(c.sid).find(m=>m.title===c.scope),part=sm?.part||(/^期[中末]$/.test(c.scope)?c.scope:"all"),{s,qs:all,cs}=await bank(c.sid,part),out=el("div"),ex=S.exam[c.sid],T=c.mins;
  const qs=sm&&!sm.part?all.filter(q=>sm.sections.some(x=>inSec(c.sid,x)(q))):all;
  const tg=sm&&!sm.part&&sm.sections.every(x=>x.tags)?new Set(sm.sections.flatMap(x=>x.tags)):null,topicsIn=l=>topics(l).filter(t=>!tg||tg.has(t.k));
  const go=n=>{c.stage=n;save();route().then(()=>scrollTo(0,0))};
  const pc=(g,n)=>Math.round(g/n*100)+"%";
  const nav=el("ol",{class:"steps"},STAGE.map(([n,p],i)=>el("li",{class:i<c.stage?"past":null,"aria-current":i===c.stage?"step":null},n,el("small",{},`約 ${Math.round(T*p)} 分`))));
  const head=[el("h1",{},s.title+"衝刺"),el("p",{class:"mut"},`已用 ${Math.floor((Date.now()-c.start)/6e4)} / ${T} 分`+(ex>Date.now()?`，離考試還有 ${left(ex-Date.now())}`:"")+(c.scope?`。範圍：${c.scope}，題庫 ${qs.length} 題`:"")),nav];
  if(c.stage===0){
    const set=spread(qs,Math.min(qs.length,clamp(T*.15,5,15)));
    out.append(el("p",{},"先不要翻書，直接做。這一步只是找出你最需要補的地方。"),...quiz(set,g=>{c.pre=[g,set.length];c.used=set.map(q=>q.key);go(1)}));
  }else if(c.stage===1){
    const top=topicsIn(qs).slice(0,6),set=cs.length?[...cs].map(x=>[x,Math.random()]).sort((a,b)=>(S.cards[a[0].key]?.f.stability||0)-(S.cards[b[0].key]?.f.stability||0)||a[1]-b[1]).map(x=>x[0]).slice(0,clamp(T*.35*2,8,80)):[];
    const fast=el("details",{open:true},el("summary",{},"考點速讀"));for(const x of inPart(s,chapters(s),part).filter(x=>x.ready).sort((a,b)=>(b.points||0)-(a.points||0))){const k=condense((await chapter(s.id,x.id)).notes);if(k)fast.append(el("details",{class:"unit"},el("summary",{},el("b",{},x.title),x.points?el("small",{},x.points+" 分"):""),md(k)))}
    if(fast.childElementCount<2)fast.replaceChildren(el("p",{class:"mut"},"這一科還沒有整理重點，先靠題目找弱點。"));
    out.append(el("h2",{},"先補這些，最划算"),el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},["主題","考古題數","目前答對"].map(h=>el("th",{scope:"col"},h)))),el("tbody",{},top.map(t=>el("tr",{},el("th",{scope:"row"},t.k),el("td",{},""+t.past),el("td",{},t.done?`${t.good} / ${t.done}`:"未測")))))),
      el("p",{class:"mut"},"依「考古出現次數 × 你答錯的比例」排序。考古題數只算這個網站收錄的題目。"),
      fast,
      el("h2",{},"必背卡"),set.length?drill(set.map(card=>({card})),()=>out.append(el("button",{class:"pri",onclick:()=>go(2)},"下一步：打弱點"))):el("p",{},"這一科還沒有必背卡。"),
      el("p",{style:"margin-top:32px"},el("button",{onclick:()=>go(2)},"跳過，直接打弱點")));
  }else if(c.stage===2){
    const rank={};topicsIn(qs).forEach((t,i)=>rank[t.k]=i);const key=q=>{const h=S.q[q.key];return (h?h.l?2:0:1)*1000+Math.min(...(q.tags||[]).map(k=>rank[k]??999),999)};
    const pool=[...qs].filter(q=>S.q[q.key]?.l!==1).sort((a,b)=>key(a)-key(b)).slice(0,clamp(T*.35,8,60));
    if(!pool.length)out.append(el("p",{class:"big"},"所有題目最近一次都答對了，直接模擬。"),el("button",{class:"pri",onclick:()=>go(3)},"下一步：模擬考"));
    else out.append(el("p",{class:"mut"},"先出你錯過的，再出高頻主題。答錯的題目隔幾題會再出現，補對兩次才算過關。可以按數字鍵作答。"),
      drill(pool.map(q=>({q})),()=>{c.used=[...new Set([...(c.used||[]),...pool.map(q=>q.key)])];out.append(el("button",{class:"pri",onclick:()=>go(3)},"下一步：模擬考"))}),
      el("p",{style:"margin-top:32px"},el("button",{onclick:()=>go(3)},"跳過，直接模擬")));
  }else if(!c.post){
    const u=new Set(c.used),fresh=qs.filter(q=>!u.has(q.key)&&!S.q[q.key]),n=Math.min(qs.length,clamp(T*.15,5,30));let set=spread(fresh,n);const nf=set.length;
    if(set.length<n)set=shuffle([...set,...spread(qs.filter(q=>!set.includes(q)),n-set.length)]);
    out.append(el("p",{},`共 ${set.length} 題，其中 ${nf} 題沒做過。`+(nf<set.length?"做過的題目會讓分數偏高。":"")),...quiz(set,g=>{c.post=[g,set.length,nf];save();route()}));
  }else{
    const weak=topicsIn(qs).filter(t=>t.done>t.good).slice(0,5);
    out.append(el("p",{class:"big"},(c.pre?`摸底 ${pc(...c.pre)} → `:"")+`模擬 ${pc(c.post[0],c.post[1])}`),
      c.post[2]<c.post[1]?el("p",{class:"mut"},`模擬有 ${c.post[1]-c.post[2]} 題是做過的，進步幅度可能高估。`):"",
      weak.length?el("section",{},el("h2",{},"進考場前最後看這些"),el("ol",{class:"weak"},weak.map(t=>el("li",{},t.k,el("span",{class:"mut"},`目前答對 ${t.good} / ${t.done}`))))):"",
      el("div",{class:"tabs"},el("button",{class:"pri",onclick(){S.cram={...c,start:Date.now(),stage:0,used:[],pre:null,post:null};go(0)}},"再衝一輪"),el("button",{onclick(){S.cram=null;save();location.hash="#/"}},"結束")));
  }
  return [...head,out,c.post?"":el("p",{style:"margin-top:40px"},el("button",{onclick(){S.cram=null;save();location.hash="#/"}},"放棄這次衝刺"))];
}

/* 心智圖：由重點的標題自動產生（markmap） */
async function mindmap(title,notes){
  const root={content:title,children:[]},st=[[0,root]],txt=t=>html(marked.parseInline(t.replace(/==(.+?)==/g,"$1").replace(/【[^】]+】/g,"")));
  const cut=t=>t.length>46?t.slice(0,45).replace(/[*`]+$/,"")+"…":t;
  for(const k of marked.lexer(notes)){
    const top=()=>st[st.length-1][1];
    if(k.type==="heading"){while(st[st.length-1][0]>=k.depth)st.pop();const n={content:txt(k.text),children:[]};top().children.push(n);st.push([k.depth,n])}
    else if(k.type==="list")k.items.forEach(i=>top().children.push({content:txt(cut(i.text.split("\n")[0].replace(/\*\*/g,""))),children:[]}));
    else if(k.type==="paragraph")k.text.split("\n").forEach(l=>{const m=/^(?:【[^】]+】\s*)?\*\*(.+?)\*\*/.exec(l);const t=/^【/.test(l)?l.replace(/\*\*/g,""):m&&m[1];if(t)top().children.push({content:txt(cut(t.replace(/==/g,""))),children:[]})});
    else if(k.type==="table")k.rows.forEach(r=>top().children.push({content:txt(cut(r[0].text.replace(/\*\*/g,""))),children:[]}));
  }
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","mm");svg.setAttribute("aria-label",title+"心智圖");
  const w=el("div",{class:"mmw"},svg);
  await lib("assets/vendor/d3.min.js");await lib("assets/vendor/markmap-view.js");
  const css=getComputedStyle(document.documentElement),pal=["--art","--vein","--ok","--mut"].map(v=>css.getPropertyValue(v).trim());
  setTimeout(()=>{const m=markmap.Markmap.create(svg,{duration:0,maxWidth:260,initialExpandLevel:2,color:n=>pal[(+(n.state?.path||"").split(".")[1]||0)%4]},root);setTimeout(()=>m.fit(),50)});
  return [el("p",{class:"mut"},"點圓點展開或收合，拖曳可移動，滾輪或雙指縮放。"),w];
}

/* ---------- 練習區：篩選 ---------- */
const KIND={all:"全部",neg:"否定題",combo:"組合題",case:"情境題"};
const kind=q=>/①/.test(q.stem)?"combo":/錯誤|不正確|不是|不屬|無關|不適當|不恰當|不可能|不會|不包括|不包含|最不|最無|EXCEPT|NOT |FALSE|WRONG|wrong|false/.test(q.stem)?"neg":/\d+\s*歲|病人|患者|year-old|patient/.test(q.stem)?"case":"plain";
const seg=(name,opts,val,on)=>el("div",{class:"fld",role:"group","aria-label":name},el("span",{},name),el("div",{class:"tabs"},Object.entries(opts).map(([k,t])=>el("button",{type:"button","aria-pressed":String(k===String(val)),onclick:()=>on(k)},t))));
async function practice(sid,only){
  const s=subject(sid),cs=(only?chapters(s):inPart(s,withNat(s,chapters(s)))).filter(c=>c.ready),pool=[];for(const c of cs)for(const q of (await chapter(sid,c.id)).qs)pool.push({q,c:c.id});
  const f=S.pf[sid]={ch:[],src:"all",st:"all",kind:"all",kw:"",n:"20",how:"one",...S.pf[sid]};if(only&&cs.some(c=>c.id===only)&&f.last!==only){f.ch=[only];f.last=only}
  f.ch=f.ch.filter(x=>cs.some(c=>c.id===x));
  const hits=()=>{const w=f.kw.trim().toLowerCase();return pool.filter(({q,c})=>(!f.ch.length||f.ch.includes(c))&&(f.src==="all"||(f.src==="nat"?isNat(q):f.src==="past"?isPast(q)&&!isNat(q):!isPast(q)))
    &&(f.st==="all"||(f.st==="new"?!S.q[q.key]:f.st==="bad"?S.q[q.key]?.l===0:S.fav[q.key]))&&(f.kind==="all"||kind(q)===f.kind)&&(!w||(q.stem+q.options.join(" ")+(q.tags||[]).join(" ")+(q.explain||"")+(q.zh||"")+(q.ozh||[]).join(" ")+q.source).toLowerCase().includes(w))).map(x=>x.q)};
  const out=el("div"),body=el("div",{class:"filter"});
  const draw=()=>{save();const h=hits(),n=f.n==="all"?h.length:Math.min(+f.n,h.length),set=k=>v=>{f[k]=v;draw()};
    body.replaceChildren(
      cs.length>1?el("div",{class:"fld",role:"group","aria-label":"章節"},el("span",{},"章節（可複選，不選就是全部）"),el("div",{class:"tabs"},cs.map(c=>el("button",{type:"button","aria-pressed":String(f.ch.includes(c.id)),onclick(){f.ch=f.ch.includes(c.id)?f.ch.filter(x=>x!==c.id):[...f.ch,c.id];draw()}},c.title)))):"",
      pool.some(x=>isNat(x.q))&&pool.some(x=>!isNat(x.q))?seg("來源",{all:"全部",past:"學校考古",nat:"國考",new:"練習題"},f.src,set("src")):"",
      seg("範圍",{all:"全部",new:"沒做過",bad:"答錯過",fav:"收藏"},f.st,set("st")),seg("題型",KIND,f.kind,set("kind")),
      seg("題數",{10:"10",20:"20",50:"50",all:"全部"},f.n,set("n")),seg("作答方式",{one:"逐題看答案",set:"整組批改",flip:"翻卡"},f.how,set("how")),
      el("div",{class:"tabs"},h.length?el("button",{class:"pri go",onclick(){const l=spread(h,n);panel.replaceWith(out);out.replaceChildren(el("p",{},el("button",{onclick:route},"回到篩選")),...(f.how==="set"?quiz(l):[drill(l.map(q=>({q,flip:f.how==="flip"})))]));scrollTo(0,0)}},`開始，${n} 題`):null,el("span",{class:"mut","aria-live":"polite",style:"align-self:center"},h.length?`符合 ${h.length} 題`:"沒有符合的題目，放寬條件試試。")))};
  const kw=el("input",{type:"search",id:"pk2",value:f.kw,placeholder:"例如：等容收縮、IgA、112-1",onchange(){f.kw=kw.value;draw()},onkeydown(e){if(e.key==="Enter"){e.preventDefault();f.kw=kw.value;draw()}}});
  const panel=el("section",{class:"filter"},el("div",{class:"fld"},el("label",{for:"pk2"},"關鍵字"),kw),body);draw();
  return [el("p",{class:"mut"},el("a",{href:"#/"+sid},s.title)),el("h1",{},"練習"),only?null:scope(s),panel];
}

/* ---------- 模擬考：國考真卷、比例抽題、照配分出題 ---------- */
const NATN={1:{anat:31,embryo:5,histo:10,physio:27,biochem:27},2:{micro:28,para:7,ph:15,pharm:25,path:25}};
const MED={1:"醫學（一）",2:"醫學（二）"};
async function startExam(o){S.ex={ans:{},flag:{},at:0,start:Date.now(),...o};save();if(location.hash==="#/exam/run")route();else location.hash="#/exam/run"}
async function natPaper(id){await warm(subject("nat-1"));const w=+id.slice(-1),l=[];for(const c of Object.keys(NATN[w]))l.push(...(await chapter("nat-1",c)).all.filter(q=>q.id.startsWith(id+"-")));l.sort((a,b)=>a.num-b.num);return startExam({title:`${id.slice(0,-2)} 國考 ${MED[w]}`,keys:l.map(q=>q.key),min:120})}
async function natMix(w){await warm(subject("nat-1"));const l=[];for(const [c,n] of Object.entries(NATN[w]))l.push(...spread((await chapter("nat-1",c)).qs,n));return startExam({title:"國考隨機卷 "+MED[w],keys:l.map(q=>q.key),min:120})}
async function mockPaper(sid,m){
  const {qs}=await bank(sid,"all",1),used=new Set(qs.filter(q=>isMulti(q)||q.accept).map(q=>q.key)),keys=[],pts=[];
  for(const x of m.sections){const [a]=[x.chapters||[]],p=qs.filter(q=>!used.has(q.key)&&(!a.length||a.some(c=>c==="nat"?isNat(q):q.key.startsWith(sid+"/"+c+"/")))&&(!x.tags||(q.tags||[]).some(t=>x.tags.includes(t))));for(const q of spread(p,x.n)){used.add(q.key);keys.push(q.key);pts.push(x.points/x.n)}}
  return startExam({title:m.title,keys,pts,min:m.minutes});
}
async function examRun(){
  const e=S.ex;if(!e)return [el("h1",{},"沒有進行中的考卷"),el("a",{class:"btn",href:"#/exam"},"選一份考卷")];
  const qs=[];for(const k of e.keys)qs.push(await find(k));const end=e.start+e.min*6e4;
  const clock=el("strong",{class:"timer"}),grid=el("div",{class:"grid2",role:"group","aria-label":"題號"}),view=el("div"),done=()=>Object.keys(e.ans).length;let over=false;
  const finish=()=>{if(over)return;over=true;const used=Math.min(e.min,Math.round((Date.now()-e.start)/6e4)),by={};let sc=0,full=0;
    qs.forEach((q,i)=>{const w=e.pts?.[i]??1,p=e.ans[i]==null?[]:[e.ans[i]],ok=q.void||right(q,p);full+=w;if(ok)sc+=w;const n=subject(q.key.split("/")[0]).chapters.find(c=>c.id===q.key.split("/")[1])?.title||"其他";(by[n]||=[0,0])[1]++;by[n][0]+=ok?1:0;if(p.length&&!q.void)grade(q.key,ok)});
    const bad=qs.filter((q,i)=>!q.void&&!right(q,e.ans[i]==null?[]:[e.ans[i]])).map(q=>q.key);
    S.exh.unshift({t:Date.now(),title:e.title,sc:Math.round(sc*10)/10,full:Math.round(full*10)/10,used,by,bad});S.exh.length=Math.min(S.exh.length,40);S.ex=null;save();location.hash="#/exam/result"};
  const tick=()=>{if(!clock.isConnected||over)return;const s=Math.max(0,Math.round((end-Date.now())/1e3));clock.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;clock.classList.toggle("low",s<600);if(!s){finish();return}setTimeout(tick,1e3)};
  const btns=qs.map((q,i)=>el("button",{onclick(){e.at=i;show()}},""+(i+1)));grid.append(...btns);
  const paint=()=>btns.forEach((b,i)=>{b.className=(e.ans[i]!=null?"did ":"")+(e.flag[i]?"flag ":"");i===e.at?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current");b.setAttribute("aria-label",`第 ${i+1} 題${e.ans[i]!=null?"，已作答":""}${e.flag[i]?"，待檢查":""}`)});
  let armed=false;const sub=el("button",{class:"pri",onclick(){const left=qs.length-done();if(left&&!armed){armed=true;this.textContent=`還有 ${left} 題沒寫，再按一次交卷`;return}finish()}},"交卷");
  function show(){const i=e.at,q=qs[i];save();paint();const go=n=>{e.at=Math.max(0,Math.min(qs.length-1,n));show()};
    view.replaceChildren(el("div",{class:"qcard"},el("div",{class:"meta"},el("span",{},`第 ${i+1} / ${qs.length} 題`),el("button",{class:"fav","aria-pressed":String(!!e.flag[i]),onclick(){e.flag[i]?delete e.flag[i]:e.flag[i]=1;show()}},e.flag[i]?"取消待檢查":"標記待檢查"),zhbtn(q)),el("p",{class:"stem"},q.stem,zhq(q)),
      q.fig?el("p",{class:"mut"},"這題原卷有附圖，本站沒有收錄。可到 ",el("a",{href:"https://wwwq.moex.gov.tw/exam/wFrmExamQandASearch.aspx",target:"_blank",rel:"noopener"},"考選部試題查詢")," 看原圖。"):null,
      q.options.map((o,k)=>el("button",{class:"ans","aria-pressed":String(e.ans[i]===k),onclick(){e.ans[i]===k?delete e.ans[i]:e.ans[i]=k;show()}},el("span",{class:"ltr"},"ABCDEF"[k]),el("span",{},opt(q,k))))),
      el("div",{class:"tabs"},el("button",{onclick:()=>go(i-1)},"上一題"),el("button",{onclick:()=>go(i+1)},"下一題")))}
  const key=ev=>{if(!view.isConnected){removeEventListener("keydown",key);return}if(ev.ctrlKey||ev.metaKey||/INPUT/.test(ev.target.tagName))return;const k=Math.max("1234".indexOf(ev.key),"abcd".indexOf(ev.key.toLowerCase()));if(k>=0){e.ans[e.at]=k;show()}else if(ev.key==="ArrowRight"){e.at=Math.min(qs.length-1,e.at+1);show()}else if(ev.key==="ArrowLeft"){e.at=Math.max(0,e.at-1);show()}else if(ev.key.toLowerCase()==="f"){e.flag[e.at]?delete e.flag[e.at]:e.flag[e.at]=1;show()}};addEventListener("keydown",key);
  show();setTimeout(tick);
  return [el("div",{class:"exhead"},el("h1",{},e.title),clock),el("div",{class:"exam"},view,el("aside",{},el("p",{class:"mut"},"題號。實心是已作答，有框是待檢查。"),grid,el("div",{class:"tabs"},sub,el("button",{onclick(){if(this.dataset.a){over=true;S.ex=null;save();location.hash="#/exam"}else{this.dataset.a=1;this.textContent="再按一次放棄"}}},"放棄"))))];
}

/* ---------- 遮住答案 ---------- */
function cover(root){
  const cells=[...root.querySelectorAll("mark,td:not(:first-child)")].filter(c=>!c.closest("td mark")||c.tagName==="TD");let on=false;
  const hide=(c,h)=>{c.classList.toggle("cov",h);h?(c.tabIndex=0,c.setAttribute("role","button"),c.setAttribute("aria-label","已遮住，按一下翻開")):(c.removeAttribute("tabindex"),c.removeAttribute("role"),c.removeAttribute("aria-label"))};
  const flip=e=>{const c=e.target.closest(".cov");if(c&&(e.type==="click"||e.key==="Enter"||e.key===" ")){e.preventDefault();hide(c,false)}};root.addEventListener("click",flip);root.addEventListener("keydown",flip);
  return el("div",{class:"tabs noprint"},el("button",{"aria-pressed":"false",onclick(){on=!on;cells.forEach(c=>hide(c,on));this.setAttribute("aria-pressed",String(on));this.textContent=on?"全部翻開":"遮住答案"}},"遮住答案"),el("button",{onclick:()=>print()},"列印"));
}
const bars=(l,link)=>{const mx=Math.max(1,...l.map(x=>x[1]));return el("ol",{class:"hotlist"},l.map(([k,n,t])=>el("li",{},el("span",{},link?el("a",{href:link(k)},k):k),el("i",{style:`width:${n/mx*100}%`,"aria-hidden":"true"}),el("small",{},t||n+" 題"))))};
/* 記憶曲線與學習曲線：用逐次作答紀錄算 */
function curves(){
  const by={};S.log.forEach(([k,t,ok])=>(by[k]||=[]).push([t,ok]));const G=["一天內","1–3 天","3–7 天","7–14 天","14–30 天","30 天以上"],E=[1,3,7,14,30,1e9],g=G.map(()=>[0,0]),n=[[0,0],[0,0],[0,0],[0,0]];let rep=0;
  Object.values(by).forEach(l=>l.forEach(([t,ok],i)=>{const m=n[Math.min(i,3)];m[1]++;m[0]+=ok;if(i){rep++;const d=(t-l[i-1][0])/DAY,x=g[E.findIndex(e=>d<e)];x[1]++;x[0]+=ok}}));
  if(rep<10)return el("section",{},el("h2",{},"記憶曲線"),el("p",{class:"mut"},`重做過的題目累積到 10 次就會出現，目前 ${rep} 次。`));
  const tb=(h,L,v)=>el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},[h,"答對率","次數"].map(x=>el("th",{scope:"col"},x)))),el("tbody",{},L.map((x,i)=>v[i][1]?el("tr",{},el("th",{scope:"row"},x),el("td",{class:"bar"},el("span",{class:"track"},el("i",{style:`width:${v[i][0]/v[i][1]*100}%`})),Math.round(v[i][0]/v[i][1]*100)+"%"),el("td",{},""+v[i][1])):null))));
  return el("section",{},el("h2",{},"記憶曲線"),el("p",{class:"mut"},"同一題隔多久再做，還答對多少。"),tb("間隔",G,g),el("h2",{},"學習曲線"),el("p",{class:"mut"},"同一題做到第幾次，答對多少。"),tb("第幾次",["第 1 次","第 2 次","第 3 次","第 4 次以上"],n));
}

const terms=t=>el("div",{class:"tabs terms",role:"group","aria-label":"選擇學期"},IX.terms.map(x=>el("button",{"aria-pressed":String(x.id===t),onclick(){S.term=x.id;save();route()}},x.title)));
/* 首頁小紅血球和語錄：點一下換一句 */
let QT=["你已經打開網站了，這就贏過昨天的自己。"];
const FACE=[["M34 54q5 5 10 0M56 54q5 5 10 0","M42 66q8 8 16 0"],["M35 50v6M61 50v6","M44 66q6 5 12 0"],["M34 52h10M56 52h10","M46 68q4-4 8 0"],["M34 50l8 4-8 4M66 50l-8 4 8 4","M42 65q8 10 16 0z"],["M28 40l16 9M72 40l-16 9M38 56v3M62 56v3","M40 74q10-11 20 0"],["M28 40l16 9M72 40l-16 9M38 56v3M62 56v3","M39 66h22v10h-22zM46 66v10M54 66v10"]];
/* 紅血球的圖，第 i 種表情。平時是正常的雙凹圓盤，衝刺（4 以後）是長刺的棘狀紅血球 */
const SPIKE="M50.0 12.2L59.0 21.7L72.1 17.0L75.1 29.1L89.1 30.2L85.3 42.2L97.1 49.0L87.5 58.0L94.4 68.8L81.1 72.9L81.5 85.3L67.6 83.5L61.4 94.6L50.0 87.3L38.6 94.6L32.4 83.5L18.5 85.3L18.9 72.9L5.6 68.8L12.5 58.0L2.9 49.0L14.7 42.2L10.9 30.2L24.9 29.1L27.9 17.0L41.0 21.7z";
const rbcs=i=>`<svg viewBox="0 0 100 100">${i>3?`<path d="${SPIKE}" class="c1 sp"/>`:`<ellipse cx="50" cy="54" rx="44" ry="38" class="c1"/>`}<ellipse cx="50" cy="55" rx="31" ry="25" class="c2"/><circle cx="28" cy="64" r="5" class="ck"/><circle cx="72" cy="64" r="5" class="ck"/><path d="${FACE[i][0]}" class="ey"/><path d="${FACE[i][1]}" class="mo"/></svg>`;
const rbc=i=>{const f=el("span",{class:"cell","aria-hidden":"true"});f.innerHTML=rbcs(i);return f};
const f0=(m,q)=>{m.nextElementSibling?.classList.contains("quip")&&m.nextElementSibling.remove();m.after(q)};
function hello(small){
  let last=-1;const q=el("p",{class:"qt","aria-live":"polite"}),f=el("span",{class:"cell","aria-hidden":"true"});
  const mad=small&&window.Cell?.L&&Cell.mad(),QS=mad?Cell.L.home.x:QT;
  const spin=()=>{let i;do i=Math.floor(Math.random()*QS.length);while(QS.length>1&&i===last);last=i;q.textContent=QS[i];f.innerHTML=rbcs(mad?4+Math.floor(Math.random()*2):Math.floor(Math.random()*4));f.classList.remove("hop");void f.offsetWidth;f.classList.add("hop")};
  spin();return el("button",{type:"button",class:"hello"+(small?" sm":"")+(mad?" mad":""),onclick:spin,title:"換一句"},f,q,el("span",{class:"mut"},"點我換一句"));
}
const V={
  cram,
  async home(){
    if(S.mode==="sprint"){
      const next=Object.entries(S.exam).filter(([k,t])=>t>Date.now()&&subject(k)).sort((a,b)=>a[1]-b[1])[0];
      return [hello(1),next?el("section",{class:"clock"},el("p",{},subject(next[0]).title+"考試倒數"),el("strong",{},left(next[1]-Date.now()))):el("h1",{},"還剩多少時間？"),await starter(),
        el("p",{class:"mut"},"流程：摸底 → 必背 → 弱點 → 模擬。考古題優先，答錯的會一直回來，直到你補對兩次。")];
    }
    const t=S.term||IX.now,list=IX.subjects.filter(s=>s.term===t),n=due().length;let next=null,rows=[];
    await Promise.all(list.map(s=>warm(s,chapters(s).filter(c=>!c.nat&&c.notes!==false))));for(const s of list){const cs=chapters(s),pt=partOf(s);let done=0,ready=0;for(const c of cs)if(c.ready&&!c.nat&&c.notes!==false){ready++;const k=s.id+"/"+c.id,d=await chapter(s.id,c.id),st=stepsOf(d),miss=st.find(([id])=>!S.step[k]?.[id]);if(miss){const x={s,c,k,d,miss,in:pt==="all"||!c.exam||c.exam===pt,go:!!Object.keys(S.step[k]||{}).length};if(!next||x.in&&!next.in||x.in===next.in&&x.s===next.s&&x.go&&!next.go)next=x}else done++}const nat=cs.some(c=>c.nat)||s.id==="nat-1";rows.push([s,cs.length,ready,done,nat])}
    const old=Object.keys(S.q).length>=30&&Date.now()-(S.saved||0)>14*DAY;
    return [hello(),el("h1",{},"今天讀什麼"),
      el("section",{class:"todo"},
        n?el("div",{},el("p",{},el("b",{},`先複習 ${n} 項`),el("span",{class:"mut"},"到期的題目和必背卡")),el("a",{class:"btn",href:"#/review"},"開始複習")):null,
        next?el("div",{},el("p",{},el("b",{},next.c.title),el("span",{class:"mut"},`${next.s.title}，下一步：${next.miss[1]}`)),el("a",{class:"btn pri",href:"#/"+next.k+next.miss[2]},Object.keys(S.step[next.k]||{}).length?"繼續":"開始讀"),ticks(next.k,next.d)):null,
        !n&&!next?el("div",{},el("p",{},rows.some(r=>r[2])?"這學期已加入的章節都讀完了。":"這學期還沒有教材。",el("a",{href:"#/data"},"匯入教材包"))):null),
      old?el("p",{class:"mut"},S.saved?"超過兩週沒有備份了。":"還沒有備份過學習紀錄。",el("a",{href:"#/data"},"下載備份")):null,
      activity(),el("h2",{},"科目"),terms(t),
      el("ul",{class:"tiles"},rows.map(([s,all,ready,done,nat],i)=>el("li",{class:ready||nat?null:"empty"},el("a",{href:"#/"+s.id,style:`--h:${(i*47+150)%360}`},el("i",{class:"ring",style:`--p:${ready?done/ready*100:0}`,"aria-hidden":"true"},el("span",{},ready?Math.round(done/ready*100)+"%":"")),el("span",{},el("b",{},s.title),el("small",{},[ready?`讀完 ${done} / ${ready} 章`:null,nat?"有國考題":null].filter(Boolean).join("，")||"待加教材"))))))];
  },
  async power(){
    const t=S.term||IX.now,rows=[],all=[];
    for(const s of IX.subjects.filter(s=>s.term===t)){const qs=await questions(s,1);all.push(...qs);rows.push(["#/"+s.id,s.title,qs,chapters(s).some(c=>c.ready)])}
    return [el("h1",{},"我的實力"),terms(t),table("科目",rows,all),weakest(all),curves(),legend()];
  },
  async hot(){
    const out=[el("h1",{},"高頻考點"),terms(S.term||IX.now),IX.subjects.some(s=>s.term===(S.term||IX.now)&&both(s))?natSwitch():null];let any=0;
    for(const s of IX.subjects.filter(s=>s.term===(S.term||IX.now))){const l=topics(await questions(s)).filter(t=>t.past&&t.k!=="綜合").sort((a,b)=>b.past-a.past).slice(0,12);if(!l.length)continue;any=1;const mx=l[0].past;
      out.push(el("section",{},el("h2",{},s.title),el("ol",{class:"hotlist"},l.map(t=>el("li",{},el("span",{},el("a",{href:`#/topic/${s.id}/${encodeURIComponent(t.k)}`},t.k)),el("i",{style:`width:${t.past/mx*100}%`,"aria-hidden":"true"}),el("small",{},`${natOn(s)?"考古與國考":"考古"} ${t.past} 題，`+(t.done?`答對 ${t.good} / ${t.done}`:"未測")))))))}
    out.push(el("p",{class:"mut"},any?"只統計這個網站收錄的考古題，收得越多越準。":"還沒有考古題。"),any?null:el("a",{class:"btn",href:"#/data"},"匯入教材包"));return out;
  },
  async subject(s){
    const rows=[];await warm(s,inPart(s,chapters(s)));for(const c of inPart(s,chapters(s)))rows.push([`#/${s.id}/${c.id}`,c.title,c.ready?(await chapter(s.id,c.id)).qs:[],c.ready]);
    const cs=inPart(s,chapters(s)),skip=new Set(cs.filter(c=>c.nat&&!natOn(s)).map(c=>c.title)),all=rows.filter(r=>!skip.has(r[1])).flatMap(r=>r[2]),calm=S.mode==="calm",path=[];
    if(calm){
      const info=[];for(const c of cs){const d=c.ready?await chapter(s.id,c.id):null;info.push({c,d,n:d?d.qs.length:-1,now:d?score(d.qs).now??101:102})}
      if(S.sort==="count")info.sort((a,b)=>b.n-a.n);if(S.sort==="weak")info.sort((a,b)=>a.now-b.now);
      for(const {c,d} of info){const k=s.id+"/"+c.id,x=d&&score(d.qs);path.push(el("li",{class:c.ready?null:"empty"},el("a",{href:c.nat||c.notes===false?"#/practice/"+s.id+"/"+c.id:"#/"+k},el("b",{},c.title),el("small",{},(c.points?c.points+" 分，":"")+(!d?"待加教材":x.total?`${x.total} 題，`+(skip.has(c.title)?"沒有加進練習":`掌握 ${x.now}%`):"只有重點"))),d&&!c.nat&&c.notes!==false?ticks(k,d):null))}
    }
    return [el("p",{class:"mut"},el("a",{href:"#/"},"首頁")),el("h1",{},s.title),scope(s),
      ...(!rows.length?[el("p",{},"這一科還沒有章節。匯入教材包後，章節會自動出現。")]:calm?[all.length?stats(cs,all):null,sets(s,all),await shortcuts(s,all),all.length?tools(s,cs.some(c=>c.ready&&!c.nat&&c.notes!==false)):null,el("h2",{},"章節"),all.length?sorter():null,el("ul",{class:"rows lesson"},path)]:[sets(s,all),all.length?tools(s,cs.some(c=>c.ready&&!c.nat&&c.notes!==false)):null,table("章節",rows.filter(r=>!skip.has(r[1])),all)]),
      weakest(all),sources(s),rows.length&&!calm?legend():null];
  },
  async practice(id,ch){
    if(id&&subject(id))return practice(id,ch);
    const l=[];for(const s of IX.subjects){const qs=await questions(s,1);if(qs.length)l.push([s,score(qs)])}
    return [el("h1",{},"練習"),el("p",{class:"mut"},"選一科，再挑章節、來源、題型和作答方式。"),el("ul",{class:"rows"},l.map(([s,x])=>el("li",{},el("a",{href:"#/practice/"+s.id},el("b",{},s.title),el("small",{},`${x.total} 題，已做 ${x.done}`)))))];
  },
  async exam(id){
    if(id==="run")return examRun();
    if(id==="result"){const h=S.exh[0];if(!h)return V.exam();const pc=Math.round(h.sc/h.full*100);
      const bad=[];for(const k of h.bad||[]){const q=await find(k);if(q&&usable(q))bad.push(q)}
      return [el("p",{class:"mut"},el("a",{href:"#/exam"},"模擬考")),el("h1",{},h.title),el("p",{class:"big"},`${h.sc} / ${h.full} 分（${pc}%），用時 ${h.used} 分鐘`),
        el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},["學科或章節","答對","答對率"].map(x=>el("th",{scope:"col"},x)))),el("tbody",{},Object.entries(h.by).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).map(([k,[g,n]])=>el("tr",{},el("th",{scope:"row"},k),el("td",{},`${g} / ${n}`),el("td",{},Math.round(g/n*100)+"%")))))),
        bad.length?el("section",{},el("h2",{},`檢討錯題，${bad.length} 題`),drill(bad.map(q=>({q})))):el("p",{},"全對，沒有要檢討的題目。")]}
    const ms=packs.flatMap(p=>p.mocks||[]).concat(IX.mocks||[]).filter(m=>!subject(id)||m.subject===id),ys=[];for(let y=115;y>=110;y--)for(const t of [2,1])ys.push([y,t]);
    const ready=[];for(const s of IX.subjects)if(!subject(id)||s.id===id){const n=(await questions(s)).length;if(n>=10&&s.id!=="nat-1")ready.push([s,n])}
    const sel=el("select",{id:"ms"},ready.map(([s,n])=>el("option",{value:s.id},`${s.title}（${n} 題）`))),num=el("select",{id:"mn2"},[20,30,50,80,100].map(n=>el("option",{value:n},n+" 題")));num.value=50;
    return [el("h1",{},"模擬考"),S.ex?el("p",{},el("a",{class:"btn hot",href:"#/exam/run"},"繼續："+S.ex.title)):null,
      ms.length?el("section",{},el("h2",{},"照公告配分"),el("ul",{class:"rows"},ms.map(m=>el("li",{},el("div",{class:"stick",style:"position:static;border:0"},el("b",{},m.title),el("span",{class:"mut"},`${m.sections.reduce((a,x)=>a+x.n,0)} 題，${m.minutes} 分鐘，滿分 ${m.sections.reduce((a,x)=>a+x.points,0)}`),el("button",{class:"pri",onclick:()=>mockPaper(m.subject,m)},"開始")))))):null,
      ready.length?el("section",{},el("h2",{},"自己出一份"),el("form",{class:"start",onsubmit(ev){ev.preventDefault();const n=+num.value;mockPaper(sel.value,{title:subject(sel.value).title+"模擬考",minutes:Math.round(n*.8),sections:[{points:100,n}]})}},el("div",{class:"fld"},el("label",{for:"ms"},"科目"),sel),el("div",{class:"fld"},el("label",{for:"mn2"},"題數（每題約 48 秒）"),num),el("p",{},el("button",{class:"pri go"},"開始模擬考")))):null,
      !subject(id)||id==="nat-1"?el("section",{},el("h2",{},"一階國考"),el("p",{class:"mut"},"每份 100 題、120 分鐘，時間到自動交卷。真卷的答案採用考選部公告，含更正答案。隨機卷依各學科的實際題數比例抽題。"),
        el("div",{class:"tabs"},[1,2].map(w=>el("button",{class:"pri",onclick:()=>natMix(w)},"隨機卷 "+MED[w]))),
        el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},["考卷",MED[1],MED[2]].map(x=>el("th",{scope:"col"},x)))),el("tbody",{},ys.map(([y,t])=>el("tr",{},el("th",{scope:"row"},`${y} 年第${t===1?"一":"二"}次`),[1,2].map(w=>el("td",{},el("button",{onclick:()=>natPaper(`${y}-${t}-${w}`)},"開始"))))))))):null,
      S.exh.length?el("section",{},el("h2",{},"歷次成績"),el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},["考卷","日期","得分","用時"].map(x=>el("th",{scope:"col"},x)))),el("tbody",{},S.exh.map(h=>el("tr",{},el("th",{scope:"row"},h.title),el("td",{},new Date(h.t).toLocaleDateString("zh-TW")),el("td",{},`${h.sc} / ${h.full}`),el("td",{},h.used+" 分"))))))):null];
  },
  async sheet(id){
    const s=subject(id),body=el("div");for(const c of inPart(s,chapters(s)))if(c.ready&&!c.nat&&c.notes!==false){const k=condense((await chapter(id,c.id)).notes);if(k)body.append(el("h2",{},c.title),md(k))}
    return [el("p",{class:"mut noprint"},el("a",{href:"#/"+id},s.title)),el("h1",{},s.title+"速記表"),parts(s),...(body.childElementCount?[el("p",{class:"mut noprint"},"自動收集各章的必背、易錯和比較表。遮住答案後，點一格翻開一格。"),cover(body),body]:[el("p",{},"還沒有整理好的重點。匯入教材包後會自動產生。")])];
  },
  async roots(){
    const l=await get("data/roots.json",1),body=el("div");l.forEach(g=>body.append(el("h2",{},g.title),el("div",{class:"tw md"},el("table",{},el("thead",{},el("tr",{},["字根","意思","例字"].map(x=>el("th",{scope:"col"},x)))),el("tbody",{},g.rows.map(x=>el("tr",{},el("td",{},el("b",{},x[0])),el("td",{},x[1]),el("td",{},x[2]))))))));
    return [el("h1",{},"醫學字根表"),el("p",{class:"mut noprint"},"拆開字根，看到生字也能猜出意思。"),cover(body),body];
  },
  async analysis(id){
    const s=subject(id),qs=(await questions(s)).filter(isPast),ch=[];for(const c of withNat(s,chapters(s)))if(c.ready){const n=(await chapter(id,c.id)).qs.filter(isPast).length;if(n)ch.push([c.title,n])}
    if(!qs.length)return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},"考題分析"),el("p",{},"還沒有考古或國考題可以分析。")];
    const k={neg:0,combo:0,case:0,plain:0};qs.forEach(q=>k[kind(q)]++);const en=qs.filter(q=>!/[\u4e00-\u9fff]/.test(q.stem)).length,pc=n=>Math.round(n/qs.length*100)+"%";
    return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},"考題分析"),el("dl",{class:"nums"},[[qs.length,"考古與國考"],[pc(k.neg),"問「何者錯誤」"],[pc(k.combo),"①②③ 組合題"],[pc(en),"英文題幹"]].map(([n,t])=>el("div",{},el("dt",{},t),el("dd",{},""+n)))),
      el("h2",{},"最常考的 15 個主題"),el("p",{class:"mut"},"點主題直接練。主題用關鍵字自動分類，會有少數放錯。"),bars(topics(qs).filter(t=>t.k!=="綜合").sort((a,b)=>b.past-a.past).slice(0,15).map(t=>[t.k,t.past,`${t.past} 題，`+(t.done?`答對 ${t.good} / ${t.done}`:"未測")]),x=>`#/topic/${id}/${encodeURIComponent(x)}`),
      ch.length>1?el("h2",{},"各章題數"):null,ch.length>1?bars(ch.sort((a,b)=>b[1]-a[1])):null,
      el("h2",{},"題型"),bars([["一般選正確",k.plain],["否定題",k.neg],["情境題",k.case],["組合題",k.combo]].map(([a,n])=>[a,n,`${n} 題，${pc(n)}`]))];
  },
  async topic(id,t){const k=decodeURIComponent(t||""),{s,qs}=await bank(id),l=spread(qs.filter(q=>(q.tags||[]).includes(k)),30);return [el("p",{class:"mut"},el("a",{href:"#/analysis/"+id},s.title+"考題分析")),el("h1",{},k),l.length?drill(l.map(q=>({q}))):el("p",{},"沒有這個主題的題目。")]},
  async set(id,k){const {s,qs}=await bank(id),t=(s.sets||[]).find(x=>x.key===k),l=t&&SETS[k]?qs.filter(SETS[k]):[];if(k==="rep")l.sort((a,b)=>b.rep.length-a.rep.length);
    return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},t?t.title:"找不到這組題目"),t?el("p",{},t.note):null,l.length?drill(l.map(q=>({q}))):el("p",{},"目前選的範圍沒有這組題目。")]},
  async mix(id){const {s,qs}=await bank(id);return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},"暖身"),drill(spread(qs,20).map(q=>({q})))]},
  async weak(id){
    const {s,qs}=await bank(id),t=topics(qs).slice(0,3).map(x=>x.k),l=shuffle(qs.filter(q=>(q.tags||[]).some(k=>t.includes(k)))).sort((a,b)=>(S.q[a.key]?.l??-1)-(S.q[b.key]?.l??-1)).slice(0,20);
    return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},"優先補強"),el("p",{},"主題："+t.join("、")),l.length?drill(l.map(q=>({q}))):null];
  },
  async fav(id){const {s,qs}=await bank(id),l=qs.filter(q=>S.fav[q.key]);return [el("p",{class:"mut"},el("a",{href:"#/"+id},s.title)),el("h1",{},"收藏的題目"),l.length?drill(l.map(q=>({q}))):el("p",{},"還沒有收藏。做題時按「收藏」，題目就會放在這裡。")]},
  async chapter(s,cid,tab){
    const c=chapters(s).find(x=>x.id===cid);if(!c)return V.none();
    const d=await chapter(s.id,cid),k=s.id+"/"+cid,base="#/"+k,calm=S.mode==="calm";
    const head=[el("p",{class:"mut"},el("a",{href:"#/"+s.id},s.title)),el("h1",{},c.title)];
    if(!c.ready)return [...head,el("p",{},"這一章還沒有教材。拿到講義後，做成教材包從「教材」頁匯入，這裡就會出現內容。"),el("a",{class:"btn",href:"#/data"},"前往教材頁")];
    if(c.nat||c.notes===false){location.replace("#/practice/"+k);return head}
    const past=d.qs.filter(isPast),qs=calm||!past.length?d.qs:past,short=calm?"":condense(d.notes);
    const tabs=(calm?[["","重點",d.notes],["flow","圖解",d.flow],["map","心智圖",d.notes],["cards",`必背卡 ${d.cards.length}`,d.cards.length],["fig",`認圖 ${d.figs.length}`,d.figs.length],["quiz",`做題 ${d.qs.length}`,d.qs.length]]
      :[["","考點速讀",d.notes],["flow","圖解",d.flow],["cards",`必背卡 ${d.cards.length}`,d.cards.length],["quiz",past.length?`考古題 ${past.length}`:`選擇題 ${qs.length}`,qs.length]]).filter(t=>t[2]);
    const nav=el("div",{class:"tabs"},tabs.map(t=>el("a",{class:"btn",href:base+(t[0]&&"/"+t[0]),"aria-current":(tab||"")===t[0]?"page":null},t[1])));
    const step=STEP.filter(x=>stepsOf(d).includes(x)),nx=id=>{const i=step.findIndex(x=>x[0]===id),n=step[i+1];return n?el("a",{class:"btn pri",href:base+n[2]},"下一步："+n[1]):el("a",{class:"btn pri",href:"#/"},"這章讀完了，回首頁")};
    let body;
    if(tab==="map")body=await mindmap(c.title,d.notes);
    else if(tab==="flow"&&d.flow){await lib("assets/flow.js");const w=el("div");w.append(el("button",{class:"pri",onclick(){mark(k,"flow");w.replaceChildren(nx("flow"))}},"看懂了"));body=[flowFigure(d.flow,el),calm?w:null]}
    else if(tab==="cards"){const w=el("div");body=[drill(shuffle(d.cards).map(card=>({card})),()=>{mark(k,"cards");if(calm)w.append(nx("cards"))}),w]}
    else if(tab==="fig"){const w=el("div");body=[...d.figs.map(f=>figure(f,()=>{mark(k,"fig");w.replaceChildren(nx("fig"))})),w]}
    else if(tab==="quiz")body=calm?quiz(d.qs,null,()=>mark(k,"quiz")):[drill(spread(qs,qs.length).map(q=>({q})))];
    else body=calm?[md(d.notes),el("p",{style:"margin-top:40px"},el("button",{class:"pri",onclick(){mark(k,"read");this.replaceWith(nx("read"))}},"我讀完了"))]
      :[short?md(short):el("p",{},"這一章的重點還沒有標記【必背】等標籤，先看完整版。"),short?el("details",{},el("summary",{},"看完整重點"),md(d.notes)):md(d.notes)];
    return [...head,nav,...body];
  },
  async review(){
    const items=[];
    for(const k of due()){const [a,b]=k.split("/");if(!subject(a))continue;try{const d=await chapter(a,b),q=d.qs.find(q=>q.key===k),card=d.cards.find(c=>c.key===k);if(q)items.push({q});else if(card)items.push({card})}catch{}}
    const total=Object.keys(S.cards).length;
    return [el("h1",{},"今日複習"),items.length?drill(items.slice(0,60),()=>badge()):el("p",{},total?`今天沒有到期的項目。排程裡有 ${total} 項，到期當天會出現在這裡。`:"還沒有複習排程。做過的題目和必背卡會自動排進來。"),!items.length&&total?window.Cell?.quip("free",3):null,items.length?null:el("a",{class:"btn",href:"#/"},"回首頁")];
  },
  async search(){setTimeout(()=>Find.open());return V.home()},
  async find(g,v){g=decodeURIComponent(g||"");v=decodeURIComponent(v||"");const l=await Find.set(g,v);return [el("h1",{},g==="one"?"練這一題":`「${v}」的${g}`),l.length?drill(l.map(q=>({q}))):el("p",{},"找不到這些題目。",el("button",{class:"btn",onclick:()=>Find.open(g==="one"?"":v)},"重新搜尋"))]},
  data(){
    const msg=el("p",{class:"msg","aria-live":"polite"});
    const say=(t,e)=>{msg.className="msg"+(e?" err":"");msg.textContent=t};
    const fresh=async t=>{await loadPacks();for(const k in cache)delete cache[k];Find.reset();await route();$(".msg").textContent=t};
    return [el("h1",{},"教材與備份"),el("p",{},"講義、共筆和考古做成教材包（.json）後從這裡匯入。檔案只存在這台裝置的瀏覽器，不會上傳，也不會出現在公開網站上。"),
      el("h2",{},el("label",{for:"pk"},"匯入教材包（可一次選多個）")),el("input",{type:"file",id:"pk",accept:".json",multiple:true,async onchange(){
        const ok=[];for(const f of this.files){let p;try{p=JSON.parse(await f.text())}catch{say(`「${f.name}」不是有效的 JSON 檔案。`,1);return}
          const e=checkPack(p);if(e){say(`無法匯入「${f.name}」：${e}`,1);return}ok.push(p)}
        try{for(const p of ok)await tx("readwrite",s=>s.put(p));navigator.storage?.persist?.();await fresh("已匯入："+ok.map(p=>p.name).join("、"))}catch{say("瀏覽器無法儲存教材，可能是空間不足或無痕模式。",1)}}}),msg,
      packs.length?el("ul",{class:"rows"},packs.map(p=>el("li",{},el("div",{class:"stick",style:"position:static;border:0"},el("b",{},p.name),el("span",{class:"mut"},[p.chapters.length?`${p.chapters.length} 章，${p.chapters.reduce((n,c)=>n+(c.questions||[]).length,0)} 題`:"",(p.sources||[]).length?`${p.sources.length} 個雲端連結`:""].filter(Boolean).join("，")),el("button",{async onclick(){await tx("readwrite",s=>s.delete(p.name));await fresh(`已移除「${p.name}」`)}},"移除"))))):el("p",{class:"mut"},"目前沒有匯入的教材。"),
      el("h2",{},"完整備份"),el("p",{},"備份包含學習紀錄、匯入的教材和歌單。換裝置、換瀏覽器或清除瀏覽器資料前，先下載一份放到自己的雲端硬碟。",S.saved?` 上次備份：${new Date(S.saved).toLocaleDateString("zh-TW")}。`:""),
      el("button",{onclick(){S.saved=Date.now();save();const a=el("a",{href:URL.createObjectURL(new Blob([JSON.stringify({kind:"block-study-backup",v:1,state:S,packs})],{type:"application/json"})),download:`block-study-${new Date().toISOString().slice(0,10)}.json`});a.click();say("已下載備份。")}},"下載備份"),
      el("h3",{},el("label",{for:"pr"},"還原備份")),el("p",{class:"mut"},"會取代這台裝置目前的學習紀錄。"),el("input",{type:"file",id:"pr",accept:".json",async onchange(){
        try{const p=JSON.parse(await this.files[0].text());if(p.kind!=="block-study-backup"||!p.state.cards||!p.state.q||!Array.isArray(p.packs))throw 0;
          for(const k of p.packs)if(checkPack(k))throw 0;for(const k of p.packs)await tx("readwrite",s=>s.put(k));S={...S,exam:{},step:{},day:{},fav:{},log:[],pf:{},ex:null,exh:[],mode:"calm",...p.state};save();mode();await fresh("已還原備份。")}catch{say("無法還原：這不是本站的備份檔。",1)}}})];
  },
  account(){
    const msg=el("p",{class:"msg","aria-live":"polite"}),u=Cloud.user,say=(t,e)=>{msg.className="msg"+(e?" err":"");msg.textContent=t};
    const use=m=>{S={...S,...m};save()},go=()=>Cloud.sync(S,use).then(()=>say("已同步，"+new Date().toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"})+"。")).catch(e=>say("同步失敗："+e.message,1));
    if(!Cloud.ready)return [el("h1",{},"帳號與同步"),el("p",{},"還沒有接上後端，學習紀錄只存在這台瀏覽器。站長照 README 的「雲端同步」設定完就會出現登入。"),el("a",{class:"btn",href:"#/data"},"先下載備份")];
    if(u)return [el("h1",{},"帳號與同步"),el("p",{},"目前登入：",el("b",{},u.email||"")),el("p",{class:"mut"},"做題後約 8 秒自動上傳。換裝置登入同一個帳號，兩邊的紀錄會合併。"),el("div",{class:"tabs"},el("button",{class:"pri",onclick:go},"立即同步"),el("button",{onclick:()=>Cloud.out().then(route)},"登出")),msg];
    const em=el("input",{type:"email",id:"em",autocomplete:"email",required:true}),pw=el("input",{type:"password",id:"pw",autocomplete:"current-password",minlength:8,required:true});let kind="in";
    return [el("h1",{},"登入"),el("p",{},"登入後，手機和電腦的進度會自動合併。不登入也能用全部功能。"),el("form",{class:"start",onsubmit(e){e.preventDefault();kind=e.submitter?.value||"in";say("處理中…");
      Cloud.sign(kind,em.value.trim(),pw.value).then(x=>{if(x==="confirm"){say("註冊完成，請到信箱點確認連結後再登入。");return}return Cloud.sync(S,use).then(route)}).catch(e=>say(/invalid login/i.test(e.message)?"信箱或密碼不對。":/already/i.test(e.message)?"這個信箱已經註冊過，請直接登入。":"沒有成功："+e.message,1))}},
      el("div",{class:"fld"},el("label",{for:"em"},"Email"),em),el("div",{class:"fld"},el("label",{for:"pw"},"密碼（至少 8 碼，不要和其他網站共用）"),pw),el("div",{class:"tabs"},el("button",{class:"pri",value:"in"},"登入"),el("button",{value:"up"},"註冊新帳號"))),msg];
  },
  none(){return [el("h1",{},"找不到這一頁"),window.Cell?.quip("none",2),el("a",{class:"btn",href:"#/"},"回首頁")]}
};
function checkPack(p){
  if(!p||typeof p.name!=="string"||!p.name||!Array.isArray(p.chapters))return "缺少 name 或 chapters。";
  for(const x of p.subjects||[])if(!/^[\w-]+$/.test(x.id||"")||!x.title||!IX.terms.some(t=>t.id===x.term))return "新增科目需要英數字 id、title 和正確的 term。";
  const has=id=>subject(id)||(p.subjects||[]).some(x=>x.id===id);
  for(const x of p.sources||[])if(!has(x.subject)||!x.title||!x.url)return `來源「${x.title||x.url||"未命名"}」格式有誤。`;
  for(const m of p.mocks||[])if(!has(m.subject)||!m.title||!(m.minutes>0)||!Array.isArray(m.sections)||m.sections.some(x=>!(x.n>0)||!(x.points>0)))return `模擬考「${m.title||"未命名"}」格式有誤。`;
  for(const c of p.chapters){
    if(!has(c.subject))return `找不到科目「${c.subject}」。`;
    if(!/^[\w-]+$/.test(c.id||""))return "每一章都需要英數字 id。";
    for(const q of c.questions||[]){if(q.accept){if(!q.id||!q.stem||!Array.isArray(q.accept)||!q.accept.length)return `${c.id} 的輸入題「${q.id||"未命名"}」格式有誤。`;q.options=[];q.answer=[];continue}if(!q.id||!q.stem||!Array.isArray(q.options)||![].concat(q.answer).length||[].concat(q.answer).some(a=>!Number.isInteger(a)||!q.options[a]))return `${c.id} 的題目「${q.id||q.stem||"未命名"}」格式或答案有誤。`}
    for(const f of c.figures||[])if(!f.title||!(f.svg||/^data:image\//.test(f.image||""))||!Array.isArray(f.labels))return `${c.id} 的圖像格式有誤。`;
  }
}
let turn=0;
async function route(){
  const me=++turn,[a,b,t]=location.hash.replace(/^#\/?/,"").split("/");let v;
  if(a==="cram"&&S.mode!=="sprint")mode("sprint");
  try{v=await(!a?V.home():["set","mix","weak","fav","sheet","analysis","topic"].includes(a)?(subject(b)?V[a](b,t):V.none()):["practice","exam","find"].includes(a)?V[a](b,t):["cram","review","search","data","power","hot","roots","account"].includes(a)?V[a]():!subject(a)?V.none():b?V.chapter(subject(a),b,t):V.subject(subject(a)))}
  catch(e){v=[el("h1",{},"這一頁載入失敗"),el("p",{},e.message+"。請確認網路後重新整理。")]}
  if(me!==turn)return;
  main.replaceChildren(...v.filter(Boolean));document.querySelectorAll("#links a").forEach(x=>x.getAttribute("href")==="#/"+(a==="cram"?"":a||"")?x.setAttribute("aria-current","page"):x.removeAttribute("aria-current"));
  document.title=(main.querySelector("h1")?.textContent||"")+"｜"+IX.title;badge();
}
addEventListener("hashchange",()=>{route().then(()=>{scrollTo(0,0);main.focus({preventScroll:true});Find.land()})});
/* 板塊跟著游標傾斜，越寬的板塊角度越小 */
{const Q=".tiles a,.sc,.hello,.todo>div,.flash,form.start";let cur=null;const off=()=>{if(cur){cur.classList.remove("on");cur=null}};
if(matchMedia("(hover:hover)").matches){addEventListener("pointermove",e=>{if(e.pointerType!=="mouse")return;const c=e.target.closest?.(Q);if(c!==cur){off();if(!c)return;cur=c;c.classList.add("lift");void c.offsetWidth;c.classList.add("on");cur.box=c.getBoundingClientRect()}if(!c)return;
  const b=c.box,m=Math.min(8,2200/b.width),x=Math.max(0,Math.min(1,(e.clientX-b.left)/b.width))-.5,y=Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))-.5;c.style.setProperty("--ry",(x*m).toFixed(2)+"deg");c.style.setProperty("--rx",(-y*m).toFixed(2)+"deg")},{passive:true});
document.documentElement.addEventListener("pointerleave",off);addEventListener("scroll",off,{passive:true})}}
/* 資料還沒載好就按搜尋時先記住，載好再打開 */
let early=0;const ask=()=>window.IXok?Find.open():early=1;
addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"||e.key==="/"&&!e.target.matches("input,textarea,select")&&!document.querySelector("dialog[open]")){e.preventDefault();ask()}});$("#sbtn").onclick=ask;
$(".skip").onclick=e=>{e.preventDefault();main.focus()};
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
(async()=>{try{IX=await get("data/index.json",1);BASE=IX.subjects;$(".brand").textContent=IX.title;await loadPacks();try{QT=await get("data/quotes.json",1)}catch{}const acc=$("#acc"),lab=()=>{acc.textContent=!Cloud.user?"登入":{busy:"同步中",err:"同步失敗",ok:"已同步"}[Cloud.state]||"帳號"};try{Cloud.init(await get("data/cloud.json",1),lab)}catch{}acc.hidden=!Cloud.ready;lab();window.IXok=1;Cloud.sync(S,m=>{S={...S,...m};save();route()}).catch(()=>{});$("#mbtn").onclick=music;$("#mbtn").replaceChildren(ICON("music"));$("#sbtn").prepend(ICON("search"));$("#sbtn").onpointerenter=()=>Find.build().catch(()=>{});$("#theme").onclick=()=>{S.theme=dark()?"light":"dark";save();mode();if(/\/map$/.test(location.hash))route()};sysDark.onchange=()=>mode();mode();
  document.querySelectorAll("#mode button").forEach(b=>b.onclick=()=>{mode(b.value);if(location.hash==="#/"||!location.hash)route();else location.hash="#/"});if(early)Find.open();await Cell.start();await route()}catch(e){main.textContent="網站資料載入失敗，請重新整理。"}})();
