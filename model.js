'use strict';
const VERSION = '0.7.2';
const DATA_KEY = 'web-monitor-demo-v2';
const uid = () => crypto.randomUUID();
const pref = (key, fallback) => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
const put = (key, value) => localStorage.setItem(key, value);
const statuses = {
  ok: ['●','Норма','ok'], warn: ['▲','Предупреждение','warn'],
  alarm: ['◆','Авария','danger'], missing: ['○','Нет данных','dim'], error: ['×','Ошибка измерения','measurement-error']
};
const roles = ['Просмотр','Инженер','Обслуживание','Администратор'];
const priority = ['alarm','error','warn','missing','ok'];
function foldersPath(f, id) {
  const path = [];
  while (id) {
    const folder = f.folders.find(v=>v.id===id);
    if (!folder || path.includes(folder)) break;
    path.unshift(folder);
    id=folder.parent;
  }
  return path;
}
function visibleAssets(f) {
  if (!f.scope) return f.assets;
  return f.assets.filter(a=>a.id===f.scope || foldersPath(f,a.parent).some(p=>p.id===f.scope));
}
const assignment = (f,pid) => f.assignments.find(x=>x.pid===pid && x.to===null);
const assignedTo = (f,sid) => f.assignments.find(x=>x.sid===sid && x.to===null);
function pointState(f,p) {
  const link = assignment(f,p.id);
  const device = f.devices.find(d=>d.id===link?.sid);
  if (!device || device.link==='offline' || !p.history) return 'missing';
  return p.state;
}
function worstTechnicalState(states) {
  const available = new Set(states);
  return priority.find(state=>available.has(state));
}
function assetState(f,a) {
  return worstTechnicalState(a.points.map(p=>pointState(f,p))) || 'missing';
}
function scopedEvents(f) {
  const ids = new Set(visibleAssets(f).map(a=>a.id));
  return f.events.filter(e=>!f.scope || ids.has(e.aid));
}
function hasViewedEvent(f,event,accountId=currentAccountId) {
  return Object.hasOwn(f.eventViews?.[accountId]??{},event.id);
}
function eventCounts(f,accountId=currentAccountId) {
  const events=scopedEvents(f);
  return {
    unread:events.filter(e=>!hasViewedEvent(f,e,accountId)).length,
    active:events.filter(e=>e.active).length
  };
}
function recordEventViews(f,eventIds,accountId=currentAccountId,at=Date.now()) {
  const targetIds=new Set(eventIds);
  commit(next=>{
    const firm=accessibleFirms(next,accountId).find(x=>x.id===f.id);
    if(!firm)return;
    const saved=next.firms.find(x=>x.id===f.id);
    const views=(saved.eventViews??={})[accountId]??={};
    for(const event of scopedEvents(firm)) {
      if(targetIds.has(event.id)&&!Object.hasOwn(views,event.id)) views[event.id]=at;
    }
  },true);
}
function counts(f) {
  const assets = visibleAssets(f);
  const result = {total:assets.length,points:0,unread:eventCounts(f).unread,ok:0,warn:0,alarm:0,missing:0,error:0};
  for (const a of assets) {
    result[assetState(f,a)]++;
    result.points += a.points.length;
  }
  return result;
}
function detach(f,pid,at=Date.now()) {
  const current=assignment(f,pid);
  if (current) current.to=at;
}
function attach(f,a,p,sid) {
  if (assignment(f,p.id)?.sid === sid) return;
  if (sid && (assignedTo(f,sid) || !f.devices.some(d=>d.id===sid && d.type==='sensor'))) {
    throw new Error('Датчик уже назначен или недоступен.');
  }
  const at = Date.now();
  detach(f,p.id,at);
  if (sid) f.assignments.push({sid,aid:a.id,pid:p.id,from:at,to:null});
}
