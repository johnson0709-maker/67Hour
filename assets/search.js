/* 搜尋：任何頁面按 Ctrl K 或 / 打開。左邊是結果，右邊直接看內容；題目先看題、再看答案 */
const Find=(()=>{
  const GROUP=["章節","重點","圖解","考古題","練習題","國考題"],MAX={章節:4,重點:8,圖解:4,考古題:10,練習題:6,國考題:6};
  let items=[],load=null,ready=false,step=[0,0],want="",dlg,onload=()=>{};
  const plain=t=>t.replace(/==|\*\*|`/g,"").replace(/^#{1,6}\s+|^[-*]\s+|^\d+\.\s+|^>\s*/,"").replace(/【[^】]{1,6}】/g,"").replace(/^\||\|$/g,"").replace(/\|/g,"，").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim();
  const squash=t=>t.replace(/[\s，|]/g,"").toLowerCase();
  const isQ=x=>!!x.q;

  function addChapter(s,c,d){
    const url=`#/${s.id}/${c.id}`,here=s.term===(S.term||IX.now)?1:0,now=here&&(!c.exam||c.exam===partOf(s))?1:0,base={s,c,b:here+now};
    if(d.notes||d.flow)items.push({...base,g:"章節",t:c.title,sub:s.title,u:url});
    let sec="",lines=d.notes.split("\n");
    lines.forEach((l,i)=>{const p=plain(l);if(p.length<4||/^\|?[\s|:-]+\|?$/.test(l))return;const h=/^#{2,4}\s/.test(l);if(h)sec=p;
      items.push({...base,g:"重點",t:p,sub:[s.title,c.title,h?"":sec].filter(Boolean).join(" › "),u:url,h,line:i,lines})});
    if(d.flow)items.push({...base,g:"圖解",t:d.flow.title,sub:s.title+" › "+c.title,k:d.flow.nodes.map(n=>n.t+" "+(n.d||"")).join(" "),u:url+"/flow",flow:d.flow});
    d.qs.forEach(q=>items.push({...base,g:isNat(q)?"國考題":isPast(q)?"考古題":"練習題",t:q.stem,z:q.zh,sub:[q.source,(q.tags||[])[0]].filter(Boolean).join(" · "),k:q.options.join(" ")+" "+(q.ozh||[]).join(" ")+" "+(q.explain||""),q,rep:(q.rep||[]).length}));
  }
  /* 先載目前學期，再載其他科，最後載國考；每載完一批就更新結果 */
  function build(){
    return load||=(async()=>{
      const all=IX.subjects.flatMap(s=>chapters(s).filter(c=>c.ready&&!c.nat).map(c=>({s,c}))),t=S.term||IX.now;
      const lots=[all.filter(x=>x.s.term===t&&x.s.id!=="nat-1"),all.filter(x=>x.s.term!==t&&x.s.id!=="nat-1"),all.filter(x=>x.s.id==="nat-1")];step=[0,all.length];
      for(const lot of lots){const d=await Promise.all(lot.map(({s,c})=>chapter(s.id,c.id).catch(()=>null)));lot.forEach(({s,c},i)=>d[i]&&addChapter(s,c,d[i]));step[0]+=lot.length;onload()}
      ready=true;onload();
    })().catch(e=>{load=null;throw e});
  }
  const reset=()=>{items=[];load=null;ready=false};

  /* 英文從字首比對，全大寫縮寫要整個字相同（MAC 不會找到 macrophage）；中文只要包含 */
  const esc=t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const rule=w=>/^[\w-]+$/.test(w)?(/^(?=.*[A-Z])[A-Z0-9-]{2,6}$/.test(w)?new RegExp(`(^|[^A-Za-z0-9])${esc(w)}(?![A-Za-z])`):new RegExp(`(^|[^a-z0-9])${esc(w)}`,"i")):new RegExp(esc(w),"i");
  const words=v=>v.trim().split(/\s+/).filter(Boolean);
  function match(v){
    const r=words(v).map(rule),by={};if(!r.length)return by;
    for(const x of items){let n=x.b+(x.h?1:0)+Math.min(2,x.rep||0);
      if(!r.every(e=>{const p=e.test(x.t)||x.z&&e.test(x.z)?4:e.test(x.sub)?1.5:x.k&&e.test(x.k)?1:0;n+=p;return p}))continue;
      (by[x.g]||=[]).push([n-Math.min(1,x.t.length/200),x])}
    for(const g in by)by[g]=by[g].sort((a,b)=>b[0]-a[0]).map(p=>p[1]);
    return by;
  }
  /* 找不到時，從內容裡挑拼法最接近的英文字 */
  function near(v){
    const w=(v.match(/[A-Za-z]{4,}/)||[])[0]?.toLowerCase();if(!w)return [];
    const voc=new Map();for(const x of items)for(const m of (x.t+" "+(x.k||"")).match(/[A-Za-z]{4,}/g)||[]){const k=m.toLowerCase();if(Math.abs(k.length-w.length)<=2&&(k[0]===w[0]||k[1]===w[1]))voc.set(k,(voc.get(k)||0)+1)}
    const dist=(a,b)=>{let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(p[j]+1,n[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=n}return p[b.length]};
    return [...voc].map(([k,n])=>[k,dist(w,k),n]).filter(x=>x[1]<=Math.max(1,Math.floor(w.length/4))).sort((a,b)=>a[1]-b[1]||b[2]-a[2]).slice(0,3).map(x=>x[0]);
  }
  /* 標亮：不碰 HTML，直接切字串做節點 */
  function lit(t,v){const w=words(v);if(!w.length)return [t];const r=new RegExp("("+w.map(esc).join("|")+")","gi");return t.split(r).map((p,i)=>i%2?el("mark",{class:"hit"},p):p)}
  const clip=(t,v)=>{const w=words(v)[0],i=w?t.toLowerCase().indexOf(w.toLowerCase()):-1;return i>60?"…"+t.slice(i-30):t};

  function preview(x,v,go){
    if(isQ(x)){
      const q=x.q,out=el("div"),show=()=>{out.replaceChildren(explain(q,true,true));box.classList.add("shown");btn.hidden=true};
      const btn=el("button",{type:"button",class:"pri",onclick:show},"看答案",kbd("Enter"));
      const box=el("div",{class:"pv q"},el("p",{class:"stem"},...lit(q.stem,v),zhq(q)),q.accept?null:el("ol",{class:"flat"},q.options.map((o,i)=>el("li",{class:q.ans.includes(i)?"key":null},el("span",{class:"ltr"},"ABCDEFGH"[i]),el("span",{},opt(q,i))))),
        el("div",{class:"tabs"},btn,el("a",{class:"btn",href:"#/find/one/"+encodeURIComponent(q.key),onclick:close},"做這題")),out);
      box.enter=()=>btn.hidden?null:show();return box;
    }
    const link=t=>el("a",{class:"btn pri",href:x.u,onclick:()=>go(x)},t,kbd("Enter"));
    if(x.flow)return el("div",{class:"pv"},el("h3",{},x.t),el("ol",{},x.flow.nodes.map(n=>el("li",{},el("b",{},...lit(n.t,v)),n.d?el("span",{class:"mut"},"："+n.d):null))),link("打開圖解"));
    if(x.g==="章節")return el("div",{class:"pv"},el("h3",{},x.t),el("p",{class:"mut"},x.sub),link("打開這一章"));
    /* 重點：連同前後幾行一起看，表格要帶表頭 */
    let a=x.line,b=x.line+1;const L=x.lines,tb=/^\s*\|/.test(L[a]);
    if(tb){while(a>0&&/^\s*\|/.test(L[a-1]))a--;const head=L.slice(a,a+2),k=Math.max(a+2,x.line-3);a=k;b=Math.min(L.length,Math.max(k,x.line)+4);while(b>a&&!/^\s*\|/.test(L[b-1]))b--;return el("div",{class:"pv"},el("p",{class:"mut"},x.sub),md([...head,...L.slice(a,b)].join("\n")),link("到這一段"))}
    if(x.h)while(b<L.length&&b<x.line+14&&!/^#{1,4}\s/.test(L[b]))b++;else{while(a>x.line-4&&a>0&&!/^#/.test(L[a-1]))a--;while(b<x.line+5&&b<L.length&&!/^#/.test(L[b]))b++}
    return el("div",{class:"pv"},el("p",{class:"mut"},x.sub),md(L.slice(a,b).join("\n")),link("到這一段"));
  }

  function remember(v){v=v.trim();if(v.length<2)return;S.finds=[v,...(S.finds||[]).filter(x=>x!==v)].slice(0,8);save()}
  function close(){if(dlg?.open)dlg.close()}
  function open(v=""){
    if(!dlg){dlg=el("dialog",{class:"find","aria-label":"搜尋"});document.body.append(dlg);dlg.addEventListener("click",e=>{if(e.target===dlg)close()});dlg.addEventListener("close",()=>{onload=()=>{};dlg.replaceChildren()})}
    if(dlg.open)return;
    let only="",list=[],at=0,cur=null,rows=[];const wide=()=>innerWidth>=820;
    const inp=el("input",{type:"search",id:"fi","aria-label":"搜尋重點、圖解與題目",placeholder:"搜尋重點、圖解、題目，例如 TLR4、焦痂",autocomplete:"off",spellcheck:"false",role:"combobox","aria-expanded":"true","aria-controls":"fl",enterkeyhint:"search"});inp.value=v;
    const chips=el("div",{class:"fchips",role:"group","aria-label":"只看某一類"}),ul=el("div",{id:"fl",class:"flist",role:"listbox","aria-label":"搜尋結果"}),pane=el("div",{class:"fpane","aria-live":"polite"}),foot=el("div",{class:"ffoot"});
    const go=x=>{remember(inp.value);want=x.g==="重點"?squash(x.t).slice(0,28):"";close();if(location.hash===x.u&&want)land()};
    const put=t=>{inp.value=t;only="";at=0;draw();inp.focus()};

    function start(){
      const bad={};for(const k in S.q)if(S.q[k].l===0){const x=items.find(i=>i.q?.key===k);(x?.q.tags||[]).slice(0,1).forEach(t=>bad[t]=(bad[t]||0)+1)}
      const sec=(t,l)=>l.length?[el("h3",{},t),el("div",{class:"fsug"},l)]:[],b=t=>el("button",{type:"button",onclick:()=>put(t)},t);
      const now=items.filter(x=>x.g==="章節"&&x.b>1).slice(0,16);
      chips.replaceChildren();pane.replaceChildren();ul.parentNode?.classList.add("solo");list=[];rows=[];
      ul.replaceChildren(el("div",{class:"fstart"},...sec("最近找過",(S.finds||[]).map(b)),...sec("最近答錯的主題",Object.entries(bad).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>b(x[0]))),...sec("這次範圍的章節",now.map(x=>el("a",{class:"btn",href:x.u,onclick:close},x.t))),items.length?el("p",{class:"mut"},"英文從字首比對，全大寫縮寫要整個字相同，例如 MAC 不會找到 macrophage。"):el("p",{class:"mut"},"載入內容中…")));
      hint();
    }
    function draw(){
      const v=inp.value;if(!words(v).length)return start();
      const by=match(v),gs=GROUP.filter(g=>by[g]),sum=gs.reduce((n,g)=>n+by[g].length,0);if(only&&!by[only])only="";
      chips.replaceChildren(...(gs.length?[["","全部",sum],...gs.map(g=>[g,g,by[g].length])].map(([k,t,n])=>el("button",{type:"button","aria-pressed":String(k===only),onclick(){only=k;at=0;draw();inp.focus()}},t,el("small",{},n))):[]));
      list=[];rows=[];const f=document.createDocumentFragment();
      for(const g of only?[only]:gs){
        const l=by[g].slice(0,only?80:MAX[g]),q=isQ(by[g][0]);
        f.append(el("div",{class:"fg"},el("span",{},g),q&&by[g].length>1?el("a",{href:"#/find/"+encodeURIComponent(g)+"/"+encodeURIComponent(v.trim()),onclick(){remember(v);close()}},`練這 ${Math.min(30,by[g].length)} 題`):null));
        for(const x of l){const i=list.length;list.push(x);
          const r=el("div",{class:"fr",role:"option",id:"fr"+i,"aria-selected":"false",onclick(){at=i;pick(1)},onpointermove(e){if(e.pointerType==="mouse"&&at!==i&&wide()){at=i;pick()}}},el("b",{},...lit(clip(x.t,v),v)),x.z?el("span",{class:"fz"},...lit(x.z,v)):null,el("small",{},...lit(x.sub,v),x.rep&&!x.q.slide?el("em",{},`出現 ${x.rep+1} 次`):null));rows.push(r);f.append(r)}
        if(!only&&by[g].length>l.length)f.append(el("button",{type:"button",class:"fmore",onclick(){only=g;at=0;draw();inp.focus()}},`看全部 ${by[g].length} 筆${g}`));
      }
      if(!list.length){const n=ready?near(v):[];f.append(el("div",{class:"fstart"},el("p",{},ready?`找不到「${v.trim()}」。`:`目前載入的內容還沒有「${v.trim()}」，繼續載入中…`),n.length?el("p",{},"你是不是要找："):null,n.length?el("div",{class:"fsug"},n.map(t=>el("button",{type:"button",onclick:()=>put(t)},t))):ready?el("p",{class:"mut"},"換英文名、學名或少打幾個字試試。"):null))}
      else if(!ready)f.append(el("p",{class:"mut fload"},`其他科目載入中（${step[0]} / ${step[1]} 章）`));
      ul.replaceChildren(f);at=Math.min(at,Math.max(0,list.length-1));pane.replaceChildren();cur=null;ul.parentNode.classList.toggle("solo",!list.length);if(list.length&&wide())pick();else hint();
    }
    function pick(tap){
      rows.forEach((r,i)=>r.setAttribute("aria-selected",String(i===at)));inp.setAttribute("aria-activedescendant","fr"+at);const x=list[at],r=rows[at];if(!x)return;
      if(wide()){cur=preview(x,inp.value,go);pane.replaceChildren(cur);pane.scrollTop=0}
      else if(tap){const had=r.nextElementSibling?.classList.contains("pv");ul.querySelectorAll(":scope>.pv").forEach(e=>e.remove());cur=null;if(had){r.setAttribute("aria-selected","false")}else{cur=preview(x,inp.value,go);r.after(cur);r.scrollIntoView({block:"start",behavior:"smooth"})}}
      hint();
    }
    function hint(){const x=list[at];foot.replaceChildren(...[["↑ ↓","選擇"],x?["Enter",isQ(x)?"看答案":"打開"]:null,["Esc","關閉"]].filter(Boolean).map(([k,t])=>el("span",{},el("kbd",{},k)," "+t)))}
    const move=n=>{if(!list.length)return;at=(at+n+list.length)%list.length;if(wide())pick();else{rows.forEach((r,i)=>r.setAttribute("aria-selected",String(i===at)))}rows[at].scrollIntoView({block:"nearest"})};
    inp.oninput=()=>{at=0;draw();ul.scrollTop=0};
    inp.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return; /* 注音選字中的 Enter 和方向鍵留給輸入法 */
      if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();move(e.key==="ArrowDown"?1:-1)}
      else if(e.key==="Escape"){e.preventDefault();close()}
      else if(e.key==="Enter"){e.preventDefault();const x=list[at];if(!x)return;if(isQ(x)){remember(inp.value);if(!wide()&&!cur)pick(1);else cur?.enter?.()}else{location.hash=x.u;go(x)}}
    };
    dlg.replaceChildren(el("div",{class:"fbox"},el("div",{class:"fin"},ICON("search"),inp,el("button",{type:"button",class:"fx",onclick:close,"aria-label":"關閉搜尋"},"關閉")),chips,el("div",{class:"fbody"},ul,pane),foot));
    let tm=0;onload=()=>{clearTimeout(tm);tm=setTimeout(()=>{if(dlg.open){const y=ul.scrollTop;draw();ul.scrollTop=y}},ready?0:120)};
    dlg.showModal();draw();inp.focus();inp.select();build().catch(()=>ul.append(el("p",{class:"err"},"內容載入失敗，請確認網路後再打開搜尋。")));
  }

  /* 從搜尋點進來時，捲到那一段並亮一下 */
  function land(){
    if(!want)return;const w=want;want="";const e=[...document.querySelectorAll("#main :is(h2,h3,h4,li,tr,p,blockquote)")].find(e=>squash(plain(e.textContent)).includes(w)||squash(e.textContent).includes(w));if(!e)return;
    e.closest("details")?.setAttribute("open","");e.scrollIntoView({block:"center"});e.classList.remove("landed");void e.offsetWidth;e.classList.add("landed");
  }
  async function set(g,v){await build();if(g==="one"){const q=items.find(x=>x.q?.key===v)?.q;return q?[q]:[]}return (match(v)[g]||[]).map(x=>x.q).filter(Boolean).slice(0,30)}
  return {open,close,land,set,build,reset};
})();
