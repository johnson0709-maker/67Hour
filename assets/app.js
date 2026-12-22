"use strict";
const $=s=>document.querySelector(s), main=$("#main");
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){if(k.startsWith("on"))e[k]=a[k];else if(a[k]===true)e.setAttribute(k,"");else if(a[k]!=null&&a[k]!==false)e.setAttribute(k,a[k])}e.append(...c.flat().filter(x=>x!=null));return e};
const DAY=864e5, kbd=k=>el("kbd",{},k);

/* 學習紀錄：存在這台裝置的瀏覽器 */
let S={cards:{},q:{},term:null,saved:0,music:null,cram:null,exam:{},mode:"calm",step:{},theme:"auto",day:{},fav:{},sort:"order"};
try{S=Object.assign(S,JSON.parse(localStorage.getItem("bs")||"{}"))}catch{}
const save=()=>{try{localStorage.setItem("bs",JSON.stringify(S))}catch{}badge()};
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
  const t=today();(S.day[t]||=[0,0])[ok?0:1]++;
  if(!again)plan(key,ok);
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

const cache={};
const subject=id=>IX.subjects.find(s=>s.id===id);
const packed=(s,c)=>packs.flatMap(p=>p.chapters.filter(x=>x.subject===s&&x.id===c));
function chapters(s){
  const l=s.chapters.map(c=>({...c,ready:c.ready||packed(s.id,c.id).length>0}));
  packs.forEach(p=>p.chapters.forEach(x=>{if(x.subject===s.id&&!l.some(c=>c.id===x.id))l.push({id:x.id,title:x.title||x.id,ready:true})}));
  return l;
}
async function chapter(sid,cid){
  const k=sid+"/"+cid;if(cache[k])return cache[k];
  const c=subject(sid)?.chapters.find(c=>c.id===cid),d="data/"+sid+"/";let notes="",qs=[],figs=[];
  if(c?.ready){
    notes=await get(d+cid+".notes.txt");qs=await get(d+cid+".questions.json",1);
    for(const f of c.figures||[]){const j=await get(d+f+".figure.json",1);j.id=f;if(j.image.endsWith(".svg"))j.svg=await get(d+j.image);else j.image=d+j.image;figs.push(j)}
  }
  const own=packed(sid,cid).filter(p=>p.notes);if(own.length)notes=own.map(p=>p.notes).join("\n\n---\n\n");
  for(const p of packed(sid,cid)){qs=qs.concat(p.questions||[]);figs=figs.concat(p.figures||[])}
  qs=qs.map(q=>({...q,key:k+"/"+q.id,ans:[].concat(q.answer)}));
  return cache[k]={notes,qs,figs,cards:cards(k,notes)};
}
const allReady=()=>IX.subjects.flatMap(s=>chapters(s).filter(c=>c.ready).map(c=>({s,c})));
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
    if(!q.length){removeEventListener("keydown",onkey);box.replaceChildren(el("p",{class:"big"},`完成 ${total} 項，第一次就對 ${first.ok} 項。`));save();done?.(first);return}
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
    const x=it.q,multi=x.ans.length>1,sel=new Set();
    const opts=x.options.map((o,i)=>el("button",{class:"ans","aria-pressed":multi?"false":null,onclick:()=>{if(multi){sel.has(i)?sel.delete(i):sel.add(i);opts[i].setAttribute("aria-pressed",String(sel.has(i)))}else{sel.add(i);check()}}},el("span",{class:"ltr"},"ABCDEFGH"[i]),el("span",{},o)));
    const conf=multi?el("button",{class:"pri",onclick:()=>sel.size&&check()},"確認"):null;
    const fav=el("button",{class:"fav","aria-pressed":String(!!S.fav[x.key]),onclick(){S.fav[x.key]?delete S.fav[x.key]:S.fav[x.key]=1;save();this.setAttribute("aria-pressed",String(!!S.fav[x.key]));this.textContent=S.fav[x.key]?"★ 已收藏":"☆ 收藏"}},S.fav[x.key]?"★ 已收藏":"☆ 收藏");
    box.replaceChildren(bar,el("div",{class:"qcard"},el("div",{class:"meta"},x.source?el("span",{class:isPast(x)?"tagp":null},isPast(x)?"考古":x.source):null,(x.tags||[]).map(t=>el("span",{},t)),fav),
      el("p",{class:"stem"},x.stem+(multi?"（複選）":"")),x.image?el("img",{src:x.image,alt:"題目附圖",style:"max-width:100%"}):"",...opts,conf||"",out));
    keys=e=>{const i=Math.max("1234567".indexOf(e.key),"abcdefg".indexOf(e.key.toLowerCase()));if(i>=0&&opts[i]){e.preventDefault();opts[i].click()}else if(e.key==="Enter"&&multi&&sel.size){e.preventDefault();check()}};
    function check(){
      const ok=sel.size===x.ans.length&&[...sel].every(i=>x.ans.includes(i));
      opts.forEach((b,i)=>{b.disabled=true;b.removeAttribute("aria-pressed");if(x.ans.includes(i))b.classList.add("ok");else if(sel.has(i))b.classList.add("no")});conf?.remove();
      ok?hit++:miss++;tally();grade(x.key,ok,it.seen!=null);back(it,ok);save();
      const n=el("button",{class:"pri",onclick:next},"下一題",kbd("Enter"));
      out.replaceChildren(el("p",{class:"ex"},(ok?"答對。":"答錯，正解 "+x.ans.map(i=>"ABCDEFGH"[i]).join("、")+"。")+(x.explain||"")+(x.source?`（來源：${x.source}）`:"")),n);n.focus();keys=()=>{};
    }
  }
  next();return box;
}

/* 選擇題：整組作答後一次批改 */
function quiz(qs,after,fin){
  const box=el("div"),msg=el("p",{class:"msg","aria-live":"polite"},"已作答 0 / "+qs.length);let done=false;
  const picked=i=>[...box.querySelectorAll(`input[name=q${i}]:checked`)].map(x=>+x.value);
  qs.forEach((q,i)=>{
    const multi=q.ans.length>1;
    box.append(el("fieldset",{},el("legend",{},`${i+1}. ${q.stem}`+(multi?"（複選）":"")),
      q.image?el("img",{src:q.image,alt:"題目附圖",style:"max-width:100%"}):null,
      q.options.map((o,k)=>el("label",{class:"opt"},el("input",{type:multi?"checkbox":"radio",name:"q"+i,value:k}),el("span",{class:"ltr"},"ABCDEFGH"[k]),el("span",{},o))),
      el("p",{class:"ex",hidden:true})));
  });
  box.onchange=()=>{if(!done){msg.className="msg";msg.textContent=`已作答 ${qs.filter((_,i)=>picked(i).length).length} / ${qs.length}`}};
  const go=el("button",{class:"pri",onclick(){
    if(done){route();return}
    const miss=qs.map((_,i)=>i).filter(i=>!picked(i).length);
    if(miss.length){msg.className="msg err";msg.textContent="還沒作答：第 "+miss.map(i=>i+1).join("、")+" 題";box.children[miss[0]].scrollIntoView({block:"center"});return}
    done=true;let good=0;const weak={};
    qs.forEach((q,i)=>{
      const p=picked(i),ok=p.length===q.ans.length&&p.every(x=>q.ans.includes(x)),f=box.children[i],o=f.querySelectorAll(".opt");
      ok?good++:(q.tags||[]).forEach(t=>weak[t]=(weak[t]||0)+1);
      p.forEach(x=>{if(!q.ans.includes(x))o[x].classList.add("no")});q.ans.forEach(x=>o[x].classList.add("ok"));
      f.querySelectorAll("input").forEach(x=>x.disabled=true);
      const e=f.querySelector(".ex");e.hidden=false;e.textContent=(ok?"答對。":"答錯，正解 "+q.ans.map(x=>"ABCDEFGH"[x]).join("、")+"。")+(q.explain||"")+(q.source?`（來源：${q.source}）`:"");
      grade(q.key,ok);
    });
    const w=Object.entries(weak).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
    msg.textContent=`答對 ${good} / ${qs.length}（${Math.round(good/qs.length*100)}%）`+(w.length?"。待補強："+w.join("、"):"");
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
const questions=async s=>{const r=[];for(const c of chapters(s))if(c.ready)r.push(...(await chapter(s.id,c.id)).qs);return r};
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

/* 兩個模式：calm 平時（一章一章讀完整）、sprint 衝刺（只看考點） */
const NAV={calm:[["#/","學習"],["#/power","實力"],["#/review","複習"],["#/search","搜尋"],["#/data","教材"]],sprint:[["#/","衝刺"],["#/hot","高頻"],["#/power","實力"],["#/search","搜尋"],["#/data","教材"]]};
const sysDark=matchMedia("(prefers-color-scheme:dark)");
const dark=()=>S.theme==="auto"?sysDark.matches:S.theme==="dark";
function mode(m){
  if(m){S.mode=m;save()}
  const D=document.documentElement.dataset;D.mode=S.mode;D.theme=dark()?"dark":"light";
  const th=$("#theme");th.hidden=S.mode==="sprint";th.textContent=dark()?"淺色":"深色";th.setAttribute("aria-label","切換成"+th.textContent);
  $('meta[name=theme-color]')?.setAttribute("content",S.mode==="sprint"?"#0d0d0f":dark()?"#111a1d":"#f6f8f8");
  $("#links").replaceChildren(...NAV[S.mode].map(([h,t])=>el("a",{href:h},t,h==="#/review"?el("span",{id:"due"}):null)));
  document.querySelectorAll("#mode button").forEach(b=>b.setAttribute("aria-pressed",String(b.value===S.mode)));badge();
}

/* 平時模式：每章五步 */
const STEP=[["read","讀重點",""],["cards","必背卡","/cards"],["fig","認圖","/fig"],["quiz","做題","/quiz"]];
const stepsOf=d=>STEP.filter(([k])=>k==="read"?d.notes:k==="cards"?d.cards.length:k==="fig"?d.figs.length:d.qs.length);
const mark=(k,step)=>{(S.step[k]||={})[step]=Date.now();save()};
const ticks=(k,d)=>el("ol",{class:"path"},stepsOf(d).map(([id,t,u])=>{const ok=S.step[k]?.[id];return el("li",{class:ok?"done":null},el("a",{href:"#/"+k+u},t,ok?el("span",{class:"sr"},"（已完成）"):null))}));

/* 最近 14 天做題量 */
function activity(){
  const d=Array.from({length:14},(_,i)=>{const t=midnight(today()-(13-i)*DAY+DAY/2),x=S.day[t]||[0,0];return{t,n:x[0]+x[1],g:x[0]}}),mx=Math.max(10,...d.map(x=>x.n)),sum=d.reduce((a,x)=>a+x.n,0);
  let run=0;for(let i=13;i>=0;i--){if(d[i].n)run++;else if(i<13)break}
  return sum?el("section",{},el("h2",{},"最近 14 天"),el("p",{class:"mut"},`共作答 ${sum} 次`+(run>1?`，連續 ${run} 天`:"")),el("ol",{class:"days"},d.map(x=>{const m=new Date(x.t);return el("li",{title:`${m.getMonth()+1}/${m.getDate()}：${x.n} 次，答對 ${x.g}`},el("i",{style:`height:${x.n?Math.max(8,x.n/mx*100):3}%`,class:x.n?"on":null}),el("small",{},""+m.getDate()),el("span",{class:"sr"},`${x.n} 次`))}))):null;
}
/* 科目頁的數字與捷徑 */
function stats(cs,qs){const x=score(qs);return el("dl",{class:"nums"},[[qs.length,"題目"],[cs.filter(c=>c.ready).length+" / "+cs.length,"章節"],[x.done,"已做"],[x.first==null?"—":x.first+"%","首答正確率"]].map(([n,t])=>el("div",{},el("dt",{},t),el("dd",{},""+n))))}
async function shortcuts(s,qs){
  let next=null;for(const c of chapters(s))if(c.ready){const k=s.id+"/"+c.id,m=stepsOf(await chapter(s.id,c.id)).find(([id])=>!S.step[k]?.[id]);if(m){next={c,k,m};break}}
  const top=topics(qs)[0],fav=qs.filter(q=>S.fav[q.key]).length,card=(cls,h,t,d,go)=>el("a",{class:"sc "+cls,href:h},el("small",{},t),el("b",{},d),el("span",{},go));
  return el("div",{class:"scs"},next?card("main","#/"+next.k+next.m[2],"接著讀",next.c.title,"下一步："+next.m[1]):null,
    qs.length?card("","#/mix/"+s.id,"暖身",`隨機 ${Math.min(20,qs.length)} 題`,"考古優先，各主題輪流"):null,
    top?card("","#/weak/"+s.id,"優先補強",top.k,`考古 ${top.past} 題，`+(top.done?`目前答對 ${top.good} / ${top.done}`:"還沒測過")):null,
    fav?card("","#/fav/"+s.id,"收藏",`${fav} 題`,"考前再看一次"):null);
}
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
const isPast=q=>/考古|記題/.test(q.source||"");
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)));
function topics(qs){
  const t={};qs.forEach(q=>(q.tags||[]).forEach(k=>{const x=t[k]||=({k,past:0,n:0,good:0,done:0});x.n++;x.past+=isPast(q);const h=S.q[q.key];if(h){x.done++;x.good+=h.l}}));
  const l=Object.values(t);l.forEach(x=>x.score=(x.past+.5)*(1-(x.good+1)/(x.done+2)));
  return l.sort((a,b)=>b.score-a.score);
}
async function bank(sid){const s=subject(sid),qs=[],cs=[];for(const c of chapters(s))if(c.ready){const d=await chapter(sid,c.id);qs.push(...d.qs);cs.push(...d.cards)}return{s,qs,cs}}
/* 每個主題輪流抽，避免整組都考同一塊；考古優先 */
function spread(qs,n){
  const g={};shuffle(qs).sort((a,b)=>isPast(b)-isPast(a)).forEach(q=>(g[(q.tags||["其他"])[0]]||=[]).push(q));
  const l=shuffle(Object.values(g)),out=[];while(out.length<n&&l.some(x=>x.length))for(const x of l)if(x.length&&out.length<n)out.push(x.shift());return shuffle(out);
}
const left=ms=>{const m=Math.max(0,Math.ceil(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60);return (d?d+" 天 ":"")+(h?h+" 小時 ":"")+(d?"":m%60+" 分")};
async function starter(){
  const ready=IX.subjects.filter(s=>chapters(s).some(c=>c.ready)),qn={};for(const s of ready)qn[s.id]=(await questions(s)).length;
  const can=ready.filter(s=>qn[s.id]);if(!can.length)return el("p",{},"還沒有題目可以衝刺。",el("a",{href:"#/data"},"匯入教材包"));
  let mins=60;const c=S.cram;
  const pick=el("select",{id:"cs",onchange:fill},can.map(s=>el("option",{value:s.id},`${s.title}（${qn[s.id]} 題）`)));
  const ex=el("input",{type:"datetime-local",id:"ce"}),pad=n=>String(n).padStart(2,"0");
  function fill(){const t=S.exam[pick.value],d=new Date(t);ex.value=t>Date.now()?`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`:""}
  fill();
  const times=[30,60,120,180].map(m=>el("button",{type:"button","aria-pressed":String(m===mins),onclick(){mins=m;times.forEach(b=>b.setAttribute("aria-pressed",String(b===this)))}},m<60?m+" 分":m/60+" 小時"));
  return el("section",{class:"start"},
    c?el("p",{},el("a",{class:"btn hot",href:"#/cram"},`繼續：${subject(c.sid)?.title||"衝刺"}，第 ${c.stage+1} / 4 步`)):null,
    el("form",{onsubmit(e){e.preventDefault();const t=ex.value?new Date(ex.value).getTime():0;if(t)S.exam[pick.value]=t;else delete S.exam[pick.value];S.cram={sid:pick.value,mins,start:Date.now(),stage:0,used:[]};save();location.hash="#/cram"}},
      el("div",{class:"fld"},el("label",{for:"cs"},"科目"),pick),
      el("div",{class:"fld",role:"group","aria-label":"可用時間"},el("span",{},"這次能讀多久"),el("div",{class:"tabs"},times)),
      el("div",{class:"fld"},el("label",{for:"ce"},"考試時間（選填）"),ex),
      el("button",{class:"pri go"},"開始衝刺")));
}
const STAGE=[["摸底",.15],["必背",.35],["弱點",.35],["模擬",.15]];
async function cram(){
  const c=S.cram;if(!c||!subject(c.sid)){return [el("h1",{},"衝刺"),await starter()]}
  const {s,qs,cs}=await bank(c.sid),out=el("div"),ex=S.exam[c.sid],T=c.mins;
  const go=n=>{c.stage=n;save();route().then(()=>scrollTo(0,0))};
  const pc=(g,n)=>Math.round(g/n*100)+"%";
  const nav=el("ol",{class:"steps"},STAGE.map(([n,p],i)=>el("li",{class:i<c.stage?"past":null,"aria-current":i===c.stage?"step":null},n,el("small",{},`約 ${Math.round(T*p)} 分`))));
  const head=[el("h1",{},s.title+"衝刺"),el("p",{class:"mut"},`已用 ${Math.floor((Date.now()-c.start)/6e4)} / ${T} 分`+(ex>Date.now()?`，離考試還有 ${left(ex-Date.now())}`:"")),nav];
  if(c.stage===0){
    const set=spread(qs,Math.min(qs.length,clamp(T*.15,5,15)));
    out.append(el("p",{},"先不要翻書，直接做。這一步只是找出你最需要補的地方。"),...quiz(set,g=>{c.pre=[g,set.length];c.used=set.map(q=>q.key);go(1)}));
  }else if(c.stage===1){
    const top=topics(qs).slice(0,6),set=cs.length?[...cs].sort((a,b)=>(S.cards[a.key]?.f.stability||0)-(S.cards[b.key]?.f.stability||0)).slice(0,clamp(T*.35*2,8,80)):[];
    const fast=el("details",{open:true},el("summary",{},"考點速讀"));for(const x of chapters(s))if(x.ready){const k=condense((await chapter(s.id,x.id)).notes);if(k)fast.append(el("h3",{},x.title),md(k))}
    out.append(el("h2",{},"先補這些，最划算"),el("div",{class:"tw"},el("table",{class:"power"},el("thead",{},el("tr",{},["主題","考古題數","目前答對"].map(h=>el("th",{scope:"col"},h)))),el("tbody",{},top.map(t=>el("tr",{},el("th",{scope:"row"},t.k),el("td",{},""+t.past),el("td",{},t.done?`${t.good} / ${t.done}`:"未測")))))),
      el("p",{class:"mut"},"依「考古出現次數 × 你答錯的比例」排序。考古題數只算這個網站收錄的題目。"),
      fast,
      el("h2",{},"必背卡"),set.length?drill(set.map(card=>({card})),()=>out.append(el("button",{class:"pri",onclick:()=>go(2)},"下一步：打弱點"))):el("p",{},"這一科還沒有必背卡。"),
      el("p",{style:"margin-top:32px"},el("button",{onclick:()=>go(2)},"跳過，直接打弱點")));
  }else if(c.stage===2){
    const rank={};topics(qs).forEach((t,i)=>rank[t.k]=i);const key=q=>{const h=S.q[q.key];return (h?h.l?2:0:1)*1000+Math.min(...(q.tags||[]).map(k=>rank[k]??999),999)};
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
    const weak=topics(qs).filter(t=>t.done>t.good).slice(0,5);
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

const terms=t=>el("div",{class:"tabs terms",role:"group","aria-label":"選擇學期"},IX.terms.map(x=>el("button",{"aria-pressed":String(x.id===t),onclick(){S.term=x.id;save();route()}},x.title)));
const V={
  cram,
  async home(){
    if(S.mode==="sprint"){
      const next=Object.entries(S.exam).filter(([k,t])=>t>Date.now()&&subject(k)).sort((a,b)=>a[1]-b[1])[0];
      return [next?el("section",{class:"clock"},el("p",{},subject(next[0]).title+"考試倒數"),el("strong",{},left(next[1]-Date.now()))):el("h1",{},"還剩多少時間？"),await starter(),
        el("p",{class:"mut"},"流程：摸底 → 必背 → 弱點 → 模擬。考古題優先，答錯的會一直回來，直到你補對兩次。")];
    }
    const t=S.term||IX.now,list=IX.subjects.filter(s=>s.term===t),n=due().length;let next=null,rows=[];
    for(const s of list){const cs=chapters(s);let done=0,ready=0;for(const c of cs)if(c.ready){ready++;const k=s.id+"/"+c.id,d=await chapter(s.id,c.id),st=stepsOf(d),miss=st.find(([id])=>!S.step[k]?.[id]);if(miss){next||={s,c,k,d,miss}}else done++}rows.push([s,cs.length,ready,done])}
    const old=Object.keys(S.q).length>=30&&Date.now()-(S.saved||0)>14*DAY;
    return [el("h1",{},"今天讀什麼"),
      el("section",{class:"todo"},
        n?el("div",{},el("p",{},el("b",{},`先複習 ${n} 項`),el("span",{class:"mut"},"到期的題目和必背卡")),el("a",{class:"btn",href:"#/review"},"開始複習")):null,
        next?el("div",{},el("p",{},el("b",{},next.c.title),el("span",{class:"mut"},`${next.s.title}，下一步：${next.miss[1]}`)),el("a",{class:"btn pri",href:"#/"+next.k+next.miss[2]},Object.keys(S.step[next.k]||{}).length?"繼續":"開始讀"),ticks(next.k,next.d)):null,
        !n&&!next?el("div",{},el("p",{},rows.some(r=>r[2])?"這學期已加入的章節都讀完了。":"這學期還沒有教材。",el("a",{href:"#/data"},"匯入教材包"))):null),
      old?el("p",{class:"mut"},S.saved?"超過兩週沒有備份了。":"還沒有備份過學習紀錄。",el("a",{href:"#/data"},"下載備份")):null,
      activity(),el("h2",{},"科目"),terms(t),
      el("ul",{class:"rows"},rows.map(([s,all,ready,done])=>el("li",{class:ready?null:"empty"},el("a",{href:"#/"+s.id},el("b",{},s.title),el("small",{},ready?`讀完 ${done} / ${ready} 章`:"待加教材")))))];
  },
  async power(){
    const t=S.term||IX.now,rows=[],all=[];
    for(const s of IX.subjects.filter(s=>s.term===t)){const qs=await questions(s);all.push(...qs);rows.push(["#/"+s.id,s.title,qs,chapters(s).some(c=>c.ready)])}
    return [el("h1",{},"我的實力"),terms(t),table("科目",rows,all),weakest(all),legend()];
  },
  async hot(){
    const out=[el("h1",{},"高頻考點")];let any=0;
    for(const s of IX.subjects){const l=topics(await questions(s)).filter(t=>t.past).sort((a,b)=>b.past-a.past).slice(0,12);if(!l.length)continue;any=1;const mx=l[0].past;
      out.push(el("section",{},el("h2",{},s.title),el("ol",{class:"hotlist"},l.map(t=>el("li",{},el("span",{},t.k),el("i",{style:`width:${t.past/mx*100}%`,"aria-hidden":"true"}),el("small",{},`考古 ${t.past} 題，`+(t.done?`答對 ${t.good} / ${t.done}`:"未測")))))))}
    out.push(el("p",{class:"mut"},any?"只統計這個網站收錄的考古題，收得越多越準。":"還沒有考古題。"),any?null:el("a",{class:"btn",href:"#/data"},"匯入教材包"));return out;
  },
  async subject(s){
    const rows=[];for(const c of chapters(s))rows.push([`#/${s.id}/${c.id}`,c.title,c.ready?(await chapter(s.id,c.id)).qs:[],c.ready]);
    const all=rows.flatMap(r=>r[2]),calm=S.mode==="calm",path=[],cs=chapters(s);
    if(calm){
      const info=[];for(const c of cs){const d=c.ready?await chapter(s.id,c.id):null;info.push({c,d,n:d?d.qs.length:-1,now:d?score(d.qs).now??101:102})}
      if(S.sort==="count")info.sort((a,b)=>b.n-a.n);if(S.sort==="weak")info.sort((a,b)=>a.now-b.now);
      for(const {c,d} of info){const k=s.id+"/"+c.id,x=d&&score(d.qs);path.push(el("li",{class:c.ready?null:"empty"},el("a",{href:"#/"+k},el("b",{},c.title),el("small",{},!d?"待加教材":x.total?`${x.total} 題，掌握 ${x.now}%`:"只有重點")),d?ticks(k,d):null))}
    }
    return [el("p",{class:"mut"},el("a",{href:"#/"},"首頁")),el("h1",{},s.title),
      ...(!rows.length?[el("p",{},"這一科還沒有章節。匯入教材包後，章節會自動出現。")]:calm?[all.length?stats(cs,all):null,await shortcuts(s,all),el("h2",{},"章節"),all.length?sorter():null,el("ul",{class:"rows lesson"},path)]:[table("章節",rows,all)]),
      weakest(all),sources(s),rows.length&&!calm?legend():null];
  },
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
    const past=d.qs.filter(isPast),qs=calm||!past.length?d.qs:past,short=calm?"":condense(d.notes);
    const tabs=(calm?[["","重點",d.notes],["map","心智圖",d.notes],["cards",`必背卡 ${d.cards.length}`,d.cards.length],["fig",`認圖 ${d.figs.length}`,d.figs.length],["quiz",`做題 ${d.qs.length}`,d.qs.length]]
      :[["","考點速讀",d.notes],["cards",`必背卡 ${d.cards.length}`,d.cards.length],["quiz",past.length?`考古題 ${past.length}`:`選擇題 ${qs.length}`,qs.length]]).filter(t=>t[2]);
    const nav=el("div",{class:"tabs"},tabs.map(t=>el("a",{class:"btn",href:base+(t[0]&&"/"+t[0]),"aria-current":(tab||"")===t[0]?"page":null},t[1])));
    const step=STEP.filter(x=>stepsOf(d).includes(x)),nx=id=>{const i=step.findIndex(x=>x[0]===id),n=step[i+1];return n?el("a",{class:"btn pri",href:base+n[2]},"下一步："+n[1]):el("a",{class:"btn pri",href:"#/"},"這章讀完了，回首頁")};
    let body;
    if(tab==="map")body=await mindmap(c.title,d.notes);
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
    return [el("h1",{},"今日複習"),items.length?drill(items.slice(0,60),()=>badge()):el("p",{},total?`今天沒有到期的項目。排程裡有 ${total} 項，到期當天會出現在這裡。`:"還沒有複習排程。做過的題目和必背卡會自動排進來。"),items.length?null:el("a",{class:"btn",href:"#/"},"回首頁")];
  },
  async search(){
    await lib("assets/vendor/minisearch.js");
    const out=el("div",{"aria-live":"polite"});
    /* 英文用單字、中文用相鄰兩字切詞，英文可容許少量拼錯 */
    const tok=t=>(t.toLowerCase().match(/[a-z0-9β-]+|[\u4e00-\u9fff]+/g)||[]).flatMap(w=>/[\u4e00-\u9fff]/.test(w)&&w.length>1?Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2)):[w]);
    const ms=new MiniSearch({fields:["t"],storeFields:["t","u","c"],tokenize:tok,processTerm:x=>x}),docs=[];
    for(const {s,c} of allReady()){const d=await chapter(s.id,c.id),u=`#/${s.id}/${c.id}`;
      d.notes.split("\n").filter(l=>/[\w\u4e00-\u9fff]/.test(l)).forEach(l=>docs.push({t:l.replace(/==|[*#>|]/g," ").replace(/\s+/g," ").trim(),u,c:c.title}));
      d.qs.forEach(q=>docs.push({t:q.stem+" "+q.options.join(" "),u:u+"/quiz",c:"選擇題"}))}
    ms.addAll(docs.map((d,id)=>({id,...d})));
    const inp=el("input",{type:"search",id:"s",placeholder:"例如：等容收縮、isovolumic、EF",oninput(){
      const w=inp.value.trim();if(!w){out.replaceChildren();return}
      const l=ms.search(w,{prefix:true,combineWith:"AND",fuzzy:t=>/^[a-z]{5,}$/.test(t)?.2:false}).slice(0,20);
      out.replaceChildren(l.length?el("ul",{class:"rows"},l.map(x=>el("li",{},el("a",{href:x.u},el("span",{},x.t.length>110?x.t.slice(0,109)+"…":x.t),el("small",{},x.c))))):el("p",{},"找不到符合的內容，換一個關鍵字試試。"));
    }});
    setTimeout(()=>inp.focus());return [el("h1",{},el("label",{for:"s"},"搜尋重點與題目")),inp,out];
  },
  data(){
    const msg=el("p",{class:"msg","aria-live":"polite"});
    const say=(t,e)=>{msg.className="msg"+(e?" err":"");msg.textContent=t};
    const fresh=async t=>{await loadPacks();for(const k in cache)delete cache[k];await route();$(".msg").textContent=t};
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
          for(const k of p.packs)if(checkPack(k))throw 0;for(const k of p.packs)await tx("readwrite",s=>s.put(k));S={...S,exam:{},step:{},day:{},fav:{},mode:"calm",...p.state};save();mode();await fresh("已還原備份。")}catch{say("無法還原：這不是本站的備份檔。",1)}}})];
  },
  none(){return [el("h1",{},"找不到這一頁"),el("a",{class:"btn",href:"#/"},"回首頁")]}
};
function checkPack(p){
  if(!p||typeof p.name!=="string"||!p.name||!Array.isArray(p.chapters))return "缺少 name 或 chapters。";
  for(const x of p.subjects||[])if(!/^[\w-]+$/.test(x.id||"")||!x.title||!IX.terms.some(t=>t.id===x.term))return "新增科目需要英數字 id、title 和正確的 term。";
  const has=id=>subject(id)||(p.subjects||[]).some(x=>x.id===id);
  for(const x of p.sources||[])if(!has(x.subject)||!x.title||!x.url)return `來源「${x.title||x.url||"未命名"}」格式有誤。`;
  for(const c of p.chapters){
    if(!has(c.subject))return `找不到科目「${c.subject}」。`;
    if(!/^[\w-]+$/.test(c.id||""))return "每一章都需要英數字 id。";
    for(const q of c.questions||[]){if(!q.id||!q.stem||!Array.isArray(q.options)||![].concat(q.answer).length||[].concat(q.answer).some(a=>!Number.isInteger(a)||!q.options[a]))return `${c.id} 的題目「${q.id||q.stem||"未命名"}」格式或答案有誤。`}
    for(const f of c.figures||[])if(!f.title||!(f.svg||/^data:image\//.test(f.image||""))||!Array.isArray(f.labels))return `${c.id} 的圖像格式有誤。`;
  }
}
let turn=0;
async function route(){
  const me=++turn,[a,b,t]=location.hash.replace(/^#\/?/,"").split("/");let v;
  if(a==="cram"&&S.mode!=="sprint")mode("sprint");
  try{v=await(!a?V.home():["mix","weak","fav"].includes(a)?(subject(b)?V[a](b):V.none()):["cram","review","search","data","power","hot"].includes(a)?V[a]():!subject(a)?V.none():b?V.chapter(subject(a),b,t):V.subject(subject(a)))}
  catch(e){v=[el("h1",{},"這一頁載入失敗"),el("p",{},e.message+"。請確認網路後重新整理。")]}
  if(me!==turn)return;
  main.replaceChildren(...v.filter(Boolean));document.querySelectorAll("#links a").forEach(x=>x.getAttribute("href")==="#/"+(a==="cram"?"":a||"")?x.setAttribute("aria-current","page"):x.removeAttribute("aria-current"));
  document.title=(main.querySelector("h1")?.textContent||"")+"｜"+IX.title;badge();
}
addEventListener("hashchange",()=>{route().then(()=>{scrollTo(0,0);main.focus({preventScroll:true})})});
$(".skip").onclick=e=>{e.preventDefault();main.focus()};
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
(async()=>{try{IX=await get("data/index.json",1);BASE=IX.subjects;$(".brand").textContent=IX.title;await loadPacks();$("#mbtn").onclick=music;$("#theme").onclick=()=>{S.theme=dark()?"light":"dark";save();mode();if(/\/map$/.test(location.hash))route()};sysDark.onchange=()=>mode();mode();
  addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();location.hash="#/search"}});document.querySelectorAll("#mode button").forEach(b=>b.onclick=()=>{mode(b.value);if(location.hash==="#/"||!location.hash)route();else location.hash="#/"});await route()}catch(e){main.textContent="網站資料載入失敗，請重新整理。"}})();
