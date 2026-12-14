'use strict';
const ownerAccountId='demo-account';
const sampleAccounts=[
  ['demo-mechanic','Главный механик'],
  ['demo-director','Директор'],
  ['demo-engineer','Инженер']
];
const loginAccountIds=[ownerAccountId,...sampleAccounts.map(([id])=>id)];
function normalizeEventViews(state) {
  if(!state.demoEventViewsInitialized) {
    for(const [id,firstName] of sampleAccounts) {
      if(!state.accounts.some(a=>a.id===id))state.accounts.push({id,firstName,lastName:'',phone:'',email:''});
    }
    const example=state.firms.find(f=>f.id==='0')??state.firms[0];
    if(example) {
      for(const [id,position] of sampleAccounts) {
        if(!example.memberships.some(m=>m.accountId===id))example.memberships.push({accountId:id,role:0,scope:'',position,pending:false});
      }
      const chronological=[...example.events].sort((a,b)=>a.time-b.time);
      example.eventViews['demo-mechanic']=Object.fromEntries(chronological.map(e=>[e.id,e.time]));
      example.eventViews['demo-engineer']=Object.fromEntries(chronological.slice(0,2).map(e=>[e.id,e.time]));
    }
    state.demoEventViewsInitialized=true;
  }
}

const demoLocations=[[48.46,35.025],[48.475,35.070],[49.836,24.020],[49.855,24.052],[50.448,30.512],[46.480,30.711]];
function seed() {
  const now = Date.now();
  return Array.from({length:demoLocations.length}, (_, i) => {
    const code = String(i + 1).padStart(2,'0');
    const folders = [{id:'f1', name:'Линия 1', parent:''},{id:'f2', name:'Участок 2', parent:'f1'}];
    const devices = Array.from({length:7}, (_, j) => ({
      id:'s'+j, type:'sensor', name:'WS-D '+code+'-'+(j+1), model:j===6?'WS Basic':'WS XYZ',
      link:j===4&&i===0?'offline':'online', seen:now-(j===4&&i===0?4*3600000:60000)
    }));
    devices.push({id:'g1', type:'gateway', name:'GW-D '+code, model:'GW Demo', place:'Площадка '+code, link:'online', seen:now-90000});
    const assets = ['Вентилятор','Насос','Редуктор'].map((type,j) => ({
      id:'a'+j, name:type+' '+code+'-'+(j+1), type, serial:'D-'+code+'-'+(j+1),
      parent:['f1','f2',''][j],
      points:[0,1].map(k => ({id:'p'+(j*2+k),name:k?'Корпус':'Опора 1',
        state: k ? 'ok' : (i===1?'ok':j===0?(i===2?'alarm':'warn'):j===2?(i===3?'error':'missing'):'ok'),
        warn:4, alarm:7, history:true, measured:now-120000})),
      rules:{enabled:true, notify:false, confirmations:5, background:0.4, hysteresis:0.1, repeat:24},
      config:{interval:15, targets:[]}
    }));
    const assignments = assets.flatMap(a=>a.points.map(p=>({sid:'s'+p.id.slice(1),aid:a.id,pid:p.id,from:now-86400000*7,to:null})));
    const events = assets.flatMap(a=>a.points.filter(p=>p.state!=='ok').map(p=>({
      id:'e'+p.id, aid:a.id,pid:p.id,state:p.state,active:true,read:false,time:now-1800000
    })));
    events.push({id:'e-old',aid:'a0',pid:'p0',state:'warn',active:false,read:i===1,time:now-86400000});
    return {id:String(i),name:'Предприятие № '+code,city:'Площадка '+code,address:'Адрес '+code,lat:demoLocations[i][0],lon:demoLocations[i][1],
      folders, assets, devices, assignments, events, users:[], channels:'Журнал', role:3, scope:''};
  });
}
function normalizeState(state) {
  if(!state.accounts) {
    state.accounts=[{id:'demo-account',firstName:state.profile||'Демо-пользователь',lastName:'',phone:'',email:'demo@example.invalid'}];
    for(const f of state.firms) {
      f.memberships=[{accountId:'demo-account',position:'',role:3,scope:'',pending:false}];
      for(const u of f.users||[]) {
        const accountId='legacy-'+f.id+'-'+u.id;
        state.accounts.push({id:accountId,firstName:u.name,lastName:'',phone:'',email:''});
        f.memberships.push({accountId,position:'',role:u.role,scope:u.scope,pending:false});
      }
      delete f.users;
    }
  }
  state.preferences??={theme:pref('wm-theme','system'),equipment:pref('wm-equipment-mode','auto')};
  for(const f of state.firms) {
    const original=/^[0-3]$/.test(f.id)?Number(f.id):-1;
    if(original>=0&&f.lat===-39+original*4&&f.lon===-143+original*6) {
      [f.lat,f.lon]=demoLocations[original];
    }
    // Populate the sample address once for the four original demo enterprises.
    if(!state.demoAddressesInitialized&&!f.address&&/^[0-3]$/.test(f.id)) {
      const code=String(Number(f.id)+1).padStart(2,'0');
      if(f.city==='Площадка '+code&&f.name==='Предприятие № '+code) f.address='Адрес '+code;
    }
    f.memberships??=[{accountId:'demo-account',position:'',role:3,scope:'',pending:false}];
    f.fullName??=''; f.logo??=''; f.code??=''; f.activity??=''; f.email??=''; f.address??=/^Площадка \d{2}$/.test(f.city)?f.city.replace('Площадка','Адрес'):'';
    if(!Number.isFinite(f.lat)||!Number.isFinite(f.lon)){f.lat=null;f.lon=null}
    if(!f.eventViews) f.eventViews={[ownerAccountId]:Object.fromEntries(f.events.filter(e=>e.read).map(e=>[e.id,e.time]))};
    for(const event of f.events) delete event.read;
  }
  normalizeEventViews(state);
  state.demoAddressesInitialized=true;
  return state;
}
function initialState() { return normalizeState({version:2,firms:seed(),profile:'Демо-пользователь'}); }
function loadState() {
  try {
    const value = JSON.parse(pref(DATA_KEY,'null'));
    if (value?.version === 2 && Array.isArray(value.firms)) return normalizeState(value);
  } catch {}
  const initial=initialState();
  try { put(DATA_KEY,JSON.stringify(initial)); } catch {}
  return initial;
}
let data = loadState();
function sessionAccount() {
  try { return sessionStorage.getItem('wm-account')||pref('wm-account',ownerAccountId); }
  catch { return pref('wm-account',ownerAccountId); }
}
let currentAccountId=loginAccountIds.includes(sessionAccount())?sessionAccount():ownerAccountId;
function currentAccount() { return data.accounts.find(a=>a.id===currentAccountId); }
function selectDemoAccount(id,remember) {
  currentAccountId=loginAccountIds.includes(id)?id:ownerAccountId;
  try { sessionStorage.setItem('wm-account',currentAccountId); } catch {}
  put('wm-account',remember?currentAccountId:ownerAccountId);
  put('wm-demo',remember?'1':'0');
}
function commit(change,fromLatest=false) {
  const next = structuredClone(fromLatest?loadState():data);
  change(next);
  put(DATA_KEY,JSON.stringify(next));
  data = next;
}

function accessibleFirms(state=data,accountId=currentAccountId) {
  return state.firms.flatMap(f=>{
    const membership=f.memberships.find(m=>m.accountId===accountId&&!m.pending);
    if(!membership)return [];
    return [accountId===ownerAccountId?f:{...f,role:membership.role,scope:membership.scope}];
  });
}
