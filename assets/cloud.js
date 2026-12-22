/* 雲端同步（選用）：Supabase。data/cloud.json 沒填就完全不連線 */
const Cloud=(()=>{
  let C={},T=null,timer=0,busy=false,on=()=>{},state="off";
  const LS="bs-auth",say=s=>{state=s;on()};
  const call=async(p,o={},auth=true)=>{const r=await fetch(C.url+p,{...o,headers:{apikey:C.key,"Content-Type":"application/json",...(auth&&T?{Authorization:"Bearer "+T.access_token}:{}),...o.headers}});const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch{}if(!r.ok){const e=Error(j?.msg||j?.message||j?.error_description||"連線失敗 "+r.status);e.status=r.status;e.code=j?.error_code||j?.code;throw e}return j};
  const keep=j=>{T=j?.access_token?{access_token:j.access_token,refresh_token:j.refresh_token,exp:Date.now()+j.expires_in*1e3,email:j.user?.email,id:j.user?.id}:null;try{T?localStorage.setItem(LS,JSON.stringify(T)):localStorage.removeItem(LS)}catch{}};
  const fresh=async()=>{if(T&&T.exp-Date.now()<6e4){try{keep(await call("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:JSON.stringify({refresh_token:T.refresh_token})},false))}catch(e){if(e.status===400||e.status===401||e.status===403)keep(null);throw e}}};
  /* 兩台裝置的紀錄合併：作答取次數多的，卡片取較晚複習的，天數取大的 */
  function merge(a,b){
    const o={...b,...a};o.q={...b.q};for(const k in a.q||{})if(!o.q[k]||a.q[k].n>=o.q[k].n)o.q[k]=a.q[k];
    const last=c=>+new Date(c?.f?.last_review||0);o.cards={...b.cards};for(const k in a.cards||{})if(!o.cards[k]||last(a.cards[k])>=last(o.cards[k]))o.cards[k]=a.cards[k];
    o.step={...b.step};for(const k in a.step||{})o.step[k]={...o.step[k],...a.step[k]};
    o.day={...b.day};for(const k in a.day||{}){const x=o.day[k]||[0,0];o.day[k]=[Math.max(x[0],a.day[k][0]),Math.max(x[1],a.day[k][1])]}
    o.fav={...b.fav,...a.fav};o.exam={...b.exam,...a.exam};
    const u=(x,y,f)=>[...new Map([...(y||[]),...(x||[])].map(v=>[f(v),v])).values()];
    o.log=u(a.log,b.log,v=>v[0]+v[1]).sort((x,y)=>x[1]-y[1]).slice(-5000);o.exh=u(a.exh,b.exh,v=>v.t).sort((x,y)=>y.t-x.t).slice(0,40);return o;
  }
  const strip=s=>{const {ex,cram,...r}=s;return r};
  async function pull(S){await fresh();if(!T)return null;const r=await call("/rest/v1/progress?select=state,updated_at&user_id=eq."+T.id);return r[0]?merge(S,r[0].state):null}
  async function push(S){await fresh();if(!T)return;await call("/rest/v1/progress?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:T.id,state:strip(S),updated_at:new Date().toISOString()})})}
  return{
    merge,get ready(){return!!(C.url&&C.key)},get user(){return T},get state(){return state},
    init(c,cb){C={url:(c.url||"").replace(/\/+$/,""),key:c.key||""};on=cb||on;if(!this.ready)return;try{T=JSON.parse(localStorage.getItem(LS))}catch{}state=T?"idle":"out"},
    async sign(kind,email,password){const j=await call(kind==="up"?"/auth/v1/signup":"/auth/v1/token?grant_type=password",{method:"POST",body:JSON.stringify({email,password})},false);if(!j.access_token)return"confirm";keep(j);say("idle")},
    async out(){try{await call("/auth/v1/logout",{method:"POST"})}catch{}keep(null);say("out")},
    async sync(S,use){if(!this.ready||!T||busy)return;busy=true;say("busy");try{const m=await pull(S);if(m)use({...m,ex:S.ex,cram:S.cram});await push(m||S);say(T?"ok":"out")}catch(e){say(T?"err":"out");throw e}finally{busy=false}},
    later(S){if(!this.ready||!T)return;clearTimeout(timer);timer=setTimeout(()=>push(S()).then(()=>say("ok")).catch(()=>say("err")),8e3)}
  }
})();
