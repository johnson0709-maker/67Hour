/* 步驟圖解：一次點亮一步，可遮住考自己。資料在 data/<科目>/<章節>.flow.json */
function flowFigure(F,el){
  const narrow=innerWidth<640,W=narrow?172:212,H=narrow?122:128,bw=narrow?156:182,bh=78,pos=n=>narrow?{x:n.y,y:n.x}:{x:n.x,y:n.y};
  const mx=Math.max(...F.nodes.map(n=>pos(n).x))+1,my=Math.max(...F.nodes.map(n=>pos(n).y))+1,NS="http://www.w3.org/2000/svg";
  const sv=(t,a,...c)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);e.append(...c);return e};
  const svg=sv("svg",{viewBox:`0 0 ${mx*W} ${my*H}`,class:"flow",role:"group","aria-label":F.title}),at=Object.fromEntries(F.nodes.map(n=>{const p=pos(n);return[n.id,{cx:p.x*W+W/2,cy:p.y*H+H/2}]}));
  svg.append(sv("defs",{},sv("marker",{id:"arw",viewBox:"0 0 8 8",refX:7,refY:4,markerWidth:7,markerHeight:7,orient:"auto-start-reverse"},sv("path",{d:"M0 0L8 4L0 8z",class:"arw"}))));
  /* 主線照順序走，藥物最後 */
  const order=[...F.nodes.filter(n=>n.k!=="d"),...F.nodes.filter(n=>n.k==="d")],E=F.edges.map(([a,b,t])=>{
    const p=at[a],q=at[b],dx=q.cx-p.cx,dy=q.cy-p.cy,hz=Math.abs(dx)/bw>Math.abs(dy)/bh,s=Math.sign;
    const x1=p.cx+(hz?s(dx)*bw/2:0),y1=p.cy+(hz?0:s(dy)*bh/2),x2=q.cx-(hz?s(dx)*(bw/2+3):0),y2=q.cy-(hz?0:s(dy)*(bh/2+3));
    const c=hz?`C${(x1+x2)/2} ${y1} ${(x1+x2)/2} ${y2}`:`C${x1} ${(y1+y2)/2} ${x2} ${(y1+y2)/2}`;
    const far=hz&&!dy&&Math.abs(dx)>W*1.5||!hz&&!dx&&Math.abs(dy)>H*1.5,d=far?(hz?`M${p.cx} ${p.cy+bh/2}C${p.cx} ${p.cy+bh/2+34} ${q.cx} ${q.cy+bh/2+34} ${q.cx} ${q.cy+bh/2+3}`:`M${p.cx+bw/2} ${p.cy}C${p.cx+bw/2+14} ${p.cy} ${q.cx+bw/2+14} ${q.cy} ${q.cx+bw/2+3} ${q.cy}`):`M${x1} ${y1}${c} ${x2} ${y2}`;
    const g=sv("path",{d,class:"edge"+(F.nodes.find(n=>n.id===a).k==="d"?" drug":""),"marker-end":"url(#arw)"});svg.append(g);return{a,b,g}});
  if(narrow)svg.style.minWidth=mx*128+"px";const N={};for(const n of order){const c=at[n.id],fo=sv("foreignObject",{x:c.cx-bw/2,y:c.cy-bh/2,width:bw,height:bh}),b=el("button",{type:"button",class:"fn "+n.k,onclick:()=>{const i=order.indexOf(n);if(quiz){seen.add(n.id);cur=i;paint()}else{cur=i;top=Math.max(top,i);paint()}}},n.t);fo.append(b);svg.append(fo);N[n.id]=b}
  let cur=0,top=0,quiz=false,timer=0;const seen=new Set(),say=el("div",{class:"fsay","aria-live":"polite"}),stop=()=>{clearInterval(timer);timer=0;play.textContent="自動播放"};
  function paint(){
    order.forEach((n,i)=>{const b=N[n.id],on=quiz?seen.has(n.id):i<=top;b.classList.toggle("off",!quiz&&!on);b.classList.toggle("ask",quiz&&!on);b.classList.toggle("cur",i===cur&&on);b.textContent=quiz&&!on?"？":n.t;b.setAttribute("aria-label",quiz&&!on?`第 ${i+1} 格，點開看答案`:n.t)});
    E.forEach(({a,b,g})=>{const ok=id=>quiz||order.findIndex(n=>n.id===id)<=top;g.classList.toggle("off",!(ok(a)&&ok(b)))});
    const n=order[cur],show=!quiz||seen.has(n.id);
    say.replaceChildren(el("b",{},quiz?`想一想再點開：${seen.size} / ${order.length}`:`${cur+1} / ${order.length}`),el("strong",{},show?n.t:""),el("span",{},show?n.d:"從左上開始，先說出來，再點格子對答案。"));
    prev.disabled=quiz||cur===0;next.disabled=quiz||cur===order.length-1&&top===order.length-1;
  }
  const step=d=>{cur=Math.max(0,Math.min(order.length-1,cur+d));top=Math.max(top,cur);paint();if(cur===order.length-1&&timer)stop()};
  const prev=el("button",{type:"button",onclick(){stop();step(-1)}},"上一步"),next=el("button",{type:"button",class:"pri",onclick(){stop();step(1)}},"下一步");
  const play=el("button",{type:"button",onclick(){if(timer)return stop();quiz=false;ask.setAttribute("aria-pressed","false");if(top===order.length-1){cur=top=0;paint()}play.textContent="暫停";timer=setInterval(()=>play.isConnected?step(1):stop(),2200)}},"自動播放");
  const all=el("button",{type:"button",onclick(){stop();quiz=false;ask.setAttribute("aria-pressed","false");top=order.length-1;paint()}},"全部顯示");
  const ask=el("button",{type:"button","aria-pressed":"false",onclick(){stop();quiz=!quiz;seen.clear();cur=0;if(!quiz)top=order.length-1;this.setAttribute("aria-pressed",String(quiz));paint()}},"遮住考自己");
  paint();
  return el("section",{class:"flowbox"},el("h2",{},F.title),say,el("div",{class:"flowscroll"},svg),el("div",{class:"tabs"},prev,next,play,all,ask),el("p",{class:"mut"},"綠：起點。紅：造成傷害。黃：藥物或介入。點任一格看說明。"));
}
