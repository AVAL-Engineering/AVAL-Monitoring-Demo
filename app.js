'use strict';
const app = document.querySelector('#app');
const sections = [['home','⌂','Главная'],['equipment','▤','Оборудование'],['events','♧','Журнал событий'],['devices','◉','Устройства'],['settings','⚙','Настройки']];
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const badge = k => '<span class="status-label '+statuses[k][2]+'">'+uiIcon(k)+esc(statuses[k][1])+'</span>';
const btn = (label,action,cls='',icon='') => '<button type="button" class="'+cls+'" data-action="'+esc(action)+'"'+(icon?' title="'+esc(label)+'" aria-label="'+esc(label)+'"':'')+'>'+(icon?uiIcon(icon)+'<span>'+esc(label)+'</span>':esc(label))+'</button>';
const link = (label,route,cls='') => '<a class="'+cls+'" href="#'+esc(route)+'">'+esc(label)+'</a>';
const option = (v,n,s) => '<option value="'+esc(v)+'"'+(String(v)===String(s)?' selected':'')+'>'+esc(n)+'</option>';
const field = (label,name,value='',attrs='') => '<label class="label">'+esc(label)+'<input name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>';
const select = (label,name,options,value) => '<label class="label">'+esc(label)+'<select name="'+name+'">'+options.map(([v,n])=>option(v,n,value)).join('')+'</select></label>';
const check = (label,name,on) => '<label class="row"><input type="checkbox" name="'+name+'" '+(on?'checked':'')+'> '+esc(label)+'</label>';
const empty = message => '<p class="panel muted">'+esc(message)+'</p>';
const table = (headers, rows, cls='') => '<div class="tablewrap '+cls+'"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
const cells = (...values) => '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const fmt = ms => ms ? new Date(ms).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}) : '—';
const routeFor = (f,section='home',...tail) => ['workspace',f.id,section,...tail].join('/');
const assetRoute = (f,a,...tail) => routeFor(f,'equipment','asset',a.id,...tail);
const pathLabel = (f,a) => [...foldersPath(f,a.parent).map(p=>p.name),a.name].join(' / ');
const formValues = form => Object.fromEntries(new FormData(form));
const firmChange = (f,change) => commit(next=>change(next.firms.find(x=>x.id===f.id)));
const actions = new Map();
let activeRoute = '';
let dirty = false;
let notice = '';
let stopCharts = () => {};
function run(label,handler,cls='',icon='') {
  const id='callback-'+actions.size;
  actions.set(id,handler);
  return btn(label,id,cls,icon);
}
function report(message) {
  notice=message;
  const output=document.querySelector('#feedback');
  if(output) output.textContent=message;
}
function go(route) {
  if (activeRoute===route) return render();
  location.hash=route;
}
function save(change,message='Сохранено в этом браузере') {
  change();
  dirty=false;
  notice=message;
  render();
}
function dialog(title,body,submit,label='Сохранить',danger=false) {
  document.querySelectorAll('details[open]').forEach(d=>{if(d.closest('.account,.context')) d.open=false});
  const modal=document.querySelector('#modal');
  modal.innerHTML='<form class="stack"><div class="row spread"><h2>'+esc(title)+'</h2><button type="button" data-close aria-label="Закрыть">×</button></div>'+body+'<p class="danger" role="alert"></p><div class="row"><button class="'+(danger?'destructive':'primary')+'">'+esc(label)+'</button>'+(danger?'<button type="button" data-close>Отмена</button>':'')+'</div></form>';
  modal.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>modal.close());
  modal.querySelector('form').onsubmit=e=> {
    e.preventDefault();
    try { submit(formValues(e.target)); document.querySelector('#modal')?.close(); }
    catch(err) { modal.querySelector('[role=alert]').textContent=err.message; }
  };
  bindEmblemPickers(modal);
  if(!modal.open) modal.showModal();
}
function confirmAction(title,message,callback,label='Удалить') {
  dialog(title,'<p>'+esc(message)+'</p>',callback,label,true);
}
const systemTheme=matchMedia('(prefers-color-scheme: dark)');
function theme(value=data.preferences.theme) {
  document.documentElement.dataset.theme=value==='system'?(systemTheme.matches?'dark':'light'):value==='light'?'light':'dark';
}
theme();
systemTheme.addEventListener('change',()=>{if(data.preferences.theme==='system')theme()});
function logout() { put('wm-demo','0'); go('login'); }
function account(inSidebar=false) {
  return '<details class="account"><summary title="Мой аккаунт" aria-label="Мой аккаунт">'+uiIcon('user')+'<span class="account-name">'+esc(inSidebar?'Мой аккаунт':currentAccount()?.firstName||'Мой аккаунт')+'</span></summary><div class="menu stack"><div class="row spread"><strong>Личный аккаунт</strong>'+btn('×','close-menu')+'</div><small>'+esc(currentAccount()?.firstName)+'</small>'+link('Личные настройки','account')+link('Интерфейс · тема и язык','account/preferences')+link('Безопасность','account/security')+(accessibleFirms().length>1?link('Все предприятия','enterprises'):'')+run('Сменить демо-аккаунт',logout)+run('Выйти',logout)+'</div></details>';
}
function context(items,label='⋮',icon='',summaryClass='') {
  const displayIcon=label==='⋮'||label==='⚙';
  const content=icon?uiIcon(icon):displayIcon?uiIcon('more'):label==='＋ Добавить'?uiIcon('plus')+' Добавить':esc(label);
  return '<details class="context"><summary class="'+summaryClass+'" aria-label="'+esc(displayIcon?'Действия':label)+'" '+(icon?'title="'+esc(label)+'"':'')+'>'+content+'</summary><div class="menu stack context-popover" popover="manual">'+items.join('')+'</div></details>';
}
function login() {
  return '<div class="login"><div class="login-inner"><div class="brand">WEB Monitor</div><p class="muted">Мониторинг оборудования</p><form class="panel stack" id="login"><h2>Вход в аккаунт</h2><p class="notice">Демонстрация. Используйте встроенный демо-аккаунт. Данные и отметки просмотра хранятся в этом браузере.</p>'+select('Демо-аккаунт','account',loginAccountIds.map(id=>[id,data.accounts.find(a=>a.id===id)?.firstName||id]),currentAccountId)+check('Запомнить меня','remember',false)+'<button class="primary">Войти в демо</button>'+run('G　Войти через Google (демо)',()=>report('Google OAuth в демонстрации отключён.'))+'</form></div></div>';
}
function render() {
  releaseCompanyMap();
  releaseCoordinateMap();
  stopCharts();
  stopCharts=()=>{};
  actions.clear();
  const previousRoute=activeRoute;
  activeRoute=location.hash.slice(1);
  if(activeRoute==='enterprises'&&accessibleFirms().length===1) {
    activeRoute=entryRoute();
    history.replaceState(null,'','#'+activeRoute);
  }
  const [page,id,part,...path]=activeRoute.split('/');
  const f=accessibleFirms().find(f=>f.id===id);
  const section=sections.some(s=>s[0]===part)?part:'home';
  let tail=path;
  if(page==='workspace'&&f&&section==='equipment'&&activeRoute!==previousRoute) {
    tail=prepareEquipmentRoute(f,path);
    if(tail!==path) {
      activeRoute=routeFor(f,section,...tail);
      history.replaceState(null,'','#'+activeRoute);
    }
  }
  const configTarget=configTargetFor(page,f,section,tail,id);
  const content=configTarget?configPage(configTarget):page==='workspace'?(f?workspace(f,section,tail,previousRoute):'<div class="shell stack">'+empty('Предприятие недоступно')+link('К доступному рабочему пространству',entryRoute())+'</div>'):page==='enterprises'?companyList():login();
  app.innerHTML=content+'<p id="feedback" role="status" aria-live="polite">'+esc(notice)+'</p>'+(configTarget||page==='workspace'?'':'<footer class="app-footer">WEB Monitor · v'+VERSION+' · Демонстрационные данные</footer>')+'<dialog id="modal"></dialog>';
  notice='';
  if(page==='enterprises') bindCompanies();
  app.querySelector('#login')?.addEventListener('submit',e=>{e.preventDefault();const values=formValues(e.target);selectDemoAccount(values.account,!!values.remember);go(entryRoute())});
  app.querySelector('.workspace>main')?.addEventListener('scroll',()=>app.querySelectorAll('.context[open]').forEach(d=>d.open=false),{passive:true});
  app.querySelectorAll('.tablewrap').forEach(table=>table.addEventListener('scroll',()=>table.querySelectorAll('.context[open]').forEach(d=>d.open=false),{passive:true}));
  if(configTarget){bindConfigurator();return}
  if(f) bindSidebar(f);
  if(f&&section==='equipment') bindEquipment(f,tail);
  if(f&&section==='events') bindEvents(f);
  if(f&&section==='devices') bindDevices(f,tail);
}
function positionContextMenu(details) {
  const menu=details.querySelector('.context-popover');
  if(!menu?.showPopover) return;
  if(!details.open) {
    if(menu.matches(':popover-open'))menu.hidePopover();
    return;
  }
  if(!menu.matches(':popover-open'))menu.showPopover();
  const anchor=details.querySelector('summary').getBoundingClientRect();
  const width=menu.offsetWidth,height=menu.offsetHeight;
  const left=Math.max(8,Math.min(anchor.right-width,innerWidth-width-8));
  const top=anchor.bottom+6+height<=innerHeight?anchor.bottom+6:Math.max(8,anchor.top-height-6);
  menu.style.left=left+'px';
  menu.style.top=top+'px';
}
app.addEventListener('toggle',e=>{
  if(e.target.matches('details.context'))positionContextMenu(e.target);
  if(e.target.matches('details.address-overflow')&&e.target.open)app.querySelectorAll('.context[open]').forEach(d=>d.open=false);
},true);
app.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');
  const opened=e.target.closest('.account,.context,.address-overflow');
  app.querySelectorAll('.account[open],.context[open],.address-overflow[open]').forEach(d=>{if(d!==opened||button?.dataset.action==='close-menu')d.open=false});
  if(!button) return;
  try { actions.get(button.dataset.action)?.(); } catch(err) { report(err.message); }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') app.querySelectorAll('.account[open],.context[open],.address-overflow[open]').forEach(d=>d.open=false);
});
function routeChange() {
  if(location.hash.slice(1)===activeRoute) return;
  const next=location.hash.slice(1);
  if(configSession){
    history.replaceState(null,'','#'+activeRoute);
    requestConfigClose(next);
    return;
  }
  configOrigin=activeRoute;
  render();
}
window.addEventListener('hashchange',routeChange);
mobileWorkspace.addEventListener('change',()=>{if(!configSession&&activeRoute.startsWith('workspace/')) render()});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
if(!location.hash&&pref('wm-demo','0')==='1') history.replaceState(null,'','#'+(entryRoute()));
render();
