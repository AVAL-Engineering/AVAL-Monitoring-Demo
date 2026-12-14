'use strict';
const equipmentViews=[['all','Все агрегаты'],['structure','По структуре']];
const equipmentConditions=[['problems','Активные проблемы'],['alarm','Аварии'],['warn','Предупреждения'],['ok','В норме'],['missing','Нет данных'],['error','Ошибка измерения']];
const equipmentLabels=new Map([...equipmentViews,...equipmentConditions]);
const equipmentNavigation=new Map();
function equipmentNavState(f) {
  if(!equipmentNavigation.has(f.id)) equipmentNavigation.set(f.id,{
    filter:'all',search:'',searchOpen:false,tail:[],expanded:new Set(),scrollTop:0,
    visible:pref('wm-tree-'+f.id,data.preferences.equipment==='folders'?'closed':'open')==='open'
  });
  return equipmentNavigation.get(f.id);
}
function setEquipmentTreeVisibility(f,visible) {
  equipmentNavState(f).visible=visible;
  try{put('wm-tree-'+f.id,visible?'open':'closed')}catch{}
}
function prepareEquipmentRoute(f,tail) {
  const state=equipmentNavState(f);
  state.search='';
  state.searchOpen=false;
  const [kind,value]=tail;
  if(kind==='filter') {
    state.filter=equipmentLabels.has(value)?value:'all';
    if(state.filter!=='structure')setEquipmentTreeVisibility(f,false);
    return [];
  }
  if(kind==='folders') {
    state.filter='structure';
    return [];
  }
  if(kind==='structure') {
    const target=tail.slice(1);
    if(equipmentSelection(f,target).valid)state.filter='structure';
    return target;
  }
  if(kind==='folder'&&equipmentSelection(f,tail).valid)state.filter='structure';
  return tail;
}
function equipmentSelection(f,tail) {
  const [kind,id,view,pid]=tail;
  const asset=kind==='asset'?visibleAssets(f).find(x=>x.id===id):null;
  const point=view==='point'?asset?.points.find(x=>x.id===pid):null;
  const folderId=asset?.parent??(kind==='folder'?id:'');
  const path=foldersPath(f,folderId);
  const folder=kind==='folder'?scopedFolders(f).find(x=>x.id===id):null;
  const valid=(!['folder','asset'].includes(kind)||Boolean(folder||asset))&&(view!=='point'||Boolean(point));
  return {kind,view,asset,point,folderId,path,folder,valid};
}
function rememberEquipmentRoute(f,tail,previousRoute) {
  const selection=equipmentSelection(f,tail);
  if(!selection.valid||selection.view==='settings') return selection;
  const state=equipmentNavState(f);
  const ancestors=selection.folder?selection.path.slice(0,-1):selection.path;
  const ancestorIds=ancestors.map(parent=>parent.id);
  if(selection.point) ancestorIds.push(selection.asset.id);
  const ancestry=ancestorIds.join('/');
  if(previousRoute!==activeRoute||state.ancestry!==ancestry) {
    ancestorIds.forEach(id=>state.expanded.add(id));
  }
  state.tail=tail;
  state.ancestry=ancestry;
  return selection;
}
function scopedFolders(f) {
  if(!f.scope) return f.folders;
  const ids=new Set([f.scope,...foldersPath(f,f.scope).map(x=>x.id)]);
  visibleAssets(f).forEach(a=>foldersPath(f,a.parent).forEach(x=>ids.add(x.id)));
  return f.folders.filter(x=>ids.has(x.id)||foldersPath(f,x.parent).some(p=>p.id===f.scope));
}
function equipmentFilterMenu(filter) {
  const group=(title,items)=>'<div class="equipment-filter-group"><small>'+title+'</small>'+items.map(([key,label])=>{
    const checked=key===filter;
    return '<button type="button" data-equipment-filter="'+key+'" aria-pressed="'+checked+'"><span>'+label+'</span>'+(checked?uiIcon('ok'):'')+'</button>';
  }).join('')+'</div>';
  return context([
    group('Представление',equipmentViews),group('Состояние оборудования',equipmentConditions)
  ],'Фильтр оборудования · '+equipmentLabels.get(filter),'filter','equipment-filter-toggle'+(filter==='all'?'':' is-active'));
}
function equipmentAddress(f,{path,folder,asset,point},searchable) {
  const {filter,search,searchOpen}=equipmentNavState(f);
  const items=[{route:routeFor(f,'equipment','filter','structure'),label:'Оборудование'}];
  path.forEach(x=>items.push({route:routeFor(f,'equipment','folder',x.id),label:x.name}));
  if(asset)items.push({route:routeFor(f,'equipment','structure','asset',asset.id),label:asset.name});
  if(point)items.push({label:point.name});
  const crumb=x=>'<a href="#'+esc(x.route)+'" title="'+esc(x.label)+'">'+esc(x.label)+'</a>';
  const chevron=uiIcon('chevron','address-chevron');
  const parents=items.slice(1,-1);
  const middle=parents.length?'<details class="address-overflow"><summary title="Промежуточные уровни" aria-label="Промежуточные уровни">'+uiIcon('more')+'</summary><div class="menu stack">'+parents.map(crumb).join('')+'</div></details>'+chevron:'';
  const inline=parents.length?'<span class="address-middle">'+parents.map(x=>crumb(x)+chevron).join('')+'</span>':'';
  const current=items.at(-1).label;
  const trail=(items.length>1?crumb(items[0])+chevron+inline+middle:'')+'<span class="address-current" aria-current="page" title="'+esc(current)+'">'+esc(current)+'</span>';
  const pathLabel=items.map(x=>x.label).join(' › ');
  const nav='<nav class="address-trail" data-path-depth="'+items.length+'" '+(items.length>4?'data-long-path':'')+' aria-label="Путь к объекту" title="'+esc(pathLabel)+'">'+uiIcon('equipment')+trail+'</nav>';
  const searchLabel=folder?'Поиск в текущей ветви':'Поиск по агрегатам';
  const control=(id,label,icon)=>'<button id="'+id+'" type="button" aria-label="'+label+'" title="'+label+'">'+uiIcon(icon)+'</button>';
  return '<div class="workspace-address"><div class="address-display" '+(searchable&&searchOpen?'hidden':'')+'>'+nav+(searchable?control('equipment-search-open',searchLabel,'search'):'')+'</div>'+
    (searchable?'<div class="address-search" '+(searchOpen?'':'hidden')+'>'+uiIcon('search')+'<input id="equipment-search" type="search" aria-label="'+searchLabel+'" placeholder="Название, тип или инвентарный номер" value="'+esc(search)+'">'+control('equipment-search-close','Закрыть поиск','close')+'</div>':'')+
    equipmentFilterMenu(filter)+'</div>';
}
function folderOptions(f,excluded='') {
  return [['','Корень предприятия'],...f.folders.filter(x=>x.id!==excluded&&!foldersPath(f,x.parent).some(p=>p.id===excluded)).sort((a,b)=>foldersPath(f,a.id).map(x=>x.name).join(' / ').localeCompare(foldersPath(f,b.id).map(x=>x.name).join(' / '))).map(x=>[x.id,foldersPath(f,x.id).map(y=>y.name).join(' / ')])];
}
function equipmentTree(f,{folder,asset,point,valid},visible) {
  const {expanded}=equipmentNavState(f);
  const assets=visibleAssets(f), folders=scopedFolders(f);
  const selected=valid?(point?.id||asset?.id||folder?.id):null;
  const list=(items,groupId='',open=true)=>'<ul'+(groupId?' id="'+esc(groupId)+'"':'')+(open?'':' hidden')+'>'+items+'</ul>';
  function node(item,route,icon,children='') {
    const groupId='tree-node-'+item.id;
    const open=expanded.has(item.id);
    const toggle=children?'<button type="button" class="tree-toggle" aria-label="Ветвь: '+esc(item.name)+'" aria-expanded="'+open+'" aria-controls="'+esc(groupId)+'" data-branch="'+esc(item.id)+'">'+uiIcon('chevron')+'</button>':'<span class="tree-spacer"></span>';
    const name='<a class="tree-link" href="#'+esc(route)+'" title="'+esc(item.name)+'" '+(item.id===selected?'aria-current="page"':'')+'>'+uiIcon(icon,emblemClass(item))+'<span>'+esc(item.name)+'</span></a>';
    return '<li><div class="tree-row">'+toggle+name+'</div>'+(children?list(children,groupId,open):'')+'</li>';
  }
  function branch(parent) {
    const folderNodes=folders.filter(x=>x.parent===parent).map(x=>node(x,routeFor(f,'equipment','folder',x.id),emblemIcon(x,'folder'),branch(x.id)));
    const assetNodes=assets.filter(x=>x.parent===parent).map(x=>{
      const route=routeFor(f,'equipment','structure','asset',x.id);
      return node(x,route,emblemIcon(x,'asset'),x.points.map(p=>node(p,route+'/point/'+p.id,'point')).join(''));
    });
    return folderNodes.concat(assetNodes).join('');
  }
  const items=branch('');
  return '<div id="workspace-equipment-tree" class="sidebar-tree" role="group" aria-label="Дерево оборудования" '+(visible?'':'hidden')+'>'+(items?list(items):'<small>Оборудование пока не добавлено</small>')+'</div>';
}
function positionEquipmentTree(tree,state) {
  tree.scrollTop=state.scrollTop;
  const selected=tree.querySelector('[aria-current="page"]');
  if(selected?.getClientRects().length) {
    const view=tree.getBoundingClientRect(), row=selected.getBoundingClientRect();
    if(row.top<view.top) tree.scrollTop+=row.top-view.top;
    if(row.bottom>view.bottom) tree.scrollTop+=row.bottom-view.bottom;
  }
}
function bindEquipmentTree(f,tree) {
  const state=equipmentNavState(f);
  if(!tree.hidden)positionEquipmentTree(tree,state);
  tree.addEventListener('scroll',()=>{if(!tree.hidden)state.scrollTop=tree.scrollTop},{passive:true});
  tree.addEventListener('click',event=>{
    const toggle=event.target.closest('[data-branch]');
    if(!toggle) return;
    const id=toggle.dataset.branch, open=!state.expanded.has(id);
    if(open) state.expanded.add(id);
    else state.expanded.delete(id);
    toggle.setAttribute('aria-expanded',String(open));
    document.getElementById(toggle.getAttribute('aria-controls')).hidden=!open;
  });
}
function statePill(state){return '<span class="state-pill state-'+state+'">'+badge(state)+'</span>'}
const cardMeta=(icon,label,title='')=>'<span class="card-meta-item" title="'+esc(title)+'">'+uiIcon(icon)+'<span>'+esc(label)+'</span></span>';
function relativeMeasurement(ms){
  if(!Number.isFinite(ms))return 'Нет измерения';
  const minutes=Math.max(0,Math.floor((Date.now()-ms)/60000));
  return minutes<1?'Менее минуты назад':minutes<60?minutes+' мин назад':minutes<1440?Math.floor(minutes/60)+' ч назад':Math.floor(minutes/1440)+' дн назад';
}
function assetMeasurement(f,a){
  const state=assetState(f,a);
  // The existing synthetic series is the only source for this demo. Missing/error
  // aggregate states do not present an aggregate measurement as current.
  if(['missing','error'].includes(state))return null;
  const p=a.points.filter(p=>pointState(f,p)===state&&Number.isFinite(p.measured)&&p.measured<=Date.now()&&latestValues(f,p)).sort((x,y)=>y.measured-x.measured)[0];
  if(!p)return null;
  const value=latestValues(f,p)?.V?.[0];
  if(!Number.isFinite(value))return null;
  const end=p.measured,start=end-86400000;
  const values=Array.from({length:49},(_,i)=>sample(p,'V',start+(end-start)*i/48)[0]);
  if(!values.every(Number.isFinite))return {p,value};
  const min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  const points=values.map((v,i)=>(i*120/48).toFixed(1)+','+(32-(v-min)/span*26).toFixed(1)).join(' ');
  const delta=values[0]>0?(value/values[0]-1)*100:null;
  return {p,value,points,delta};
}
function assetCard(f,a){
  const state=assetState(f,a),m=assetMeasurement(f,a),route=assetRoute(f,a);
  const location=foldersPath(f,a.parent).map(x=>x.name).join(' / ');
  const subtitle=[a.type,location].filter(Boolean).join(' · ')||'—';
  const graph=m?.points?'<svg viewBox="0 0 120 38" class="sparkline" role="img" aria-label="Синтетическая история виброскорости за 24 часа до последнего измерения"><polyline points="'+m.points+'" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>':'<div class="sparkline-placeholder" aria-label="История недоступна"></div>';
  const trend=Number.isFinite(m?.delta)?'<small class="card-trend">'+(m.delta>0?'+':'')+Math.round(m.delta)+'% за 24 ч</small>':'';
  const latest=a.points.filter(p=>Number.isFinite(p.measured)).sort((x,y)=>y.measured-x.measured)[0];
  return '<article class="panel equipment-card asset-card state-'+state+'"><div class="card-header"><span class="machine-badge">'+uiIcon(emblemIcon(a,'asset'),'machine-icon '+emblemClass(a))+'</span><div class="card-identity">'+link(a.name,route,'card-title')+'<small>'+esc(subtitle)+'</small></div>'+statePill(state)+'</div><div class="measurement-block"><div><small>Виброскорость, мм/с</small><strong class="measurement-value">'+(m?m.value.toFixed(1):'—')+'</strong><small class="measurement-note">'+(m?'Последнее известное · '+esc(m.p.name):'Достоверное значение недоступно')+'</small></div><div class="card-series">'+trend+graph+'</div></div><div class="card-meta">'+cardMeta('rpm','— об/мин','Измеренные обороты отсутствуют')+cardMeta('temp','— °C','Измеренная температура отсутствует')+cardMeta('point',a.points.length+' точек')+cardMeta('clock',relativeMeasurement(latest?.measured),latest?fmt(latest.measured):'')+'</div><div class="card-bottom"><small>Инв. № '+esc(a.serial||'—')+'</small>'+(f.role>=1?context([link('Редактировать',assetRoute(f,a,'settings','passport')),link('Переместить',assetRoute(f,a,'settings','move')),link('Удалить',assetRoute(f,a,'settings','delete'))]):'')+'</div></article>';
}
function folderStateSummary(f,assets) {
  const countsByState=new Map();
  assets.forEach(asset=>{
    const state=assetState(f,asset);
    countsByState.set(state,(countsByState.get(state)||0)+1);
  });
  return Object.keys(statuses).filter(k=>countsByState.has(k)).map(k=>[k,countsByState.get(k)]);
}
function folderStatusPills(summary) {
  return summary.map(([k,n])=>'<span class="state-pill state-'+k+'">'+badge(k)+' <b>'+n+'</b></span>').join('');
}
function folderCard(f,folder,x) {
  const children=visibleAssets(f).filter(a=>foldersPath(f,a.parent).some(p=>p.id===x.id));
  const issues=folderStateSummary(f,children).filter(([state])=>state!=='ok');
  const warning=issues.length?'<span class="folder-issue" title="'+esc(issues.map(([k,n])=>statuses[k][1]+' '+n).join(', '))+'">'+uiIcon(issues.some(([k])=>k==='alarm')?'alarm':'warn')+'<span aria-label="Требуют внимания">'+issues.reduce((total,[,n])=>total+n,0)+'</span></span>':'';
  const actions=f.role>=1&&!f.scope?context([
    run('Редактировать',()=>editFolder(f,folder,x)),
    run('Переместить',()=>moveFolder(f,x)),
    run('Удалить',()=>deleteFolder(f,x))
  ]):'';
  return '<article class="folder-tile"><a href="#'+routeFor(f,'equipment','folder',x.id)+'" class="folder-tile-link"><span class="machine-badge folder-badge">'+uiIcon(emblemIcon(x,'folder'),'machine-icon '+emblemClass(x))+'</span><span class="folder-tile-name"><strong>'+esc(x.name)+'</strong><small>Агрегаты · '+children.length+'</small></span>'+warning+'</a>'+actions+'</article>';
}
function equipmentResults(f,folder) {
  const {filter,search}=equipmentNavState(f);
  const q=search.trim().toLocaleLowerCase();
  const showHierarchy=filter==='structure';
  const assets=visibleAssets(f).filter(a=>{
    if(showHierarchy&&!q)return a.parent===folder;
    if(folder&&!foldersPath(f,a.parent).some(p=>p.id===folder))return false;
    if(q&&!(pathLabel(f,a)+' '+a.type+' '+a.serial).toLocaleLowerCase().includes(q))return false;
    if(filter==='all'||showHierarchy)return true;
    const state=assetState(f,a);
    return filter===state||filter==='problems'&&state!=='ok';
  });
  const folders=showHierarchy&&!q?scopedFolders(f).filter(x=>x.parent===folder):[];
  const folderGroup=folders.length?'<section class="catalog-group"><h2>Папки</h2><div class="folder-grid">'+folders.map(x=>folderCard(f,folder,x)).join('')+'</div></section>':'';
  const assetGroup=assets.length?'<section class="catalog-group"><h2>Агрегаты</h2><div class="equipment-grid">'+assets.map(a=>assetCard(f,a)).join('')+'</div></section>':'';
  return folderGroup+assetGroup||empty('Агрегаты по выбранным условиям отсутствуют.');
}
// The experimental right panel is kept for a later layout review.
function equipmentContext(f,folder,a,p){
  const selectedFolder=f.folders.find(x=>x.id===folder);
  const assets=a?[a]:visibleAssets(f).filter(x=>!folder||foldersPath(f,x.parent).some(y=>y.id===folder));
  const ids=new Set(assets.map(x=>x.id));
  const issues=assets.filter(x=>assetState(f,x)!=='ok').slice(0,4);
  const events=newest(scopedEvents(f).filter(e=>ids.has(e.aid)&&(!p||e.pid===p.id))).slice(0,3);
  const title=p?.name||a?.name||selectedFolder?.name||f.name;
  return '<aside class="equipment-context stack" aria-label="Контекстная панель"><div class="row spread"><h2>Сведения</h2><small>Экспериментально</small></div><section class="panel stack"><strong>'+esc(title)+'</strong>'+(p?badge(pointState(f,p)):a?badge(assetState(f,a)):'<small>'+assets.length+' агрегатов в области</small>')+(p?link('К агрегату',assetRoute(f,a)):a?link('К агрегату',assetRoute(f,a)):'')+'</section><section class="panel stack"><h2>Требуют внимания</h2>'+(issues.length?issues.map(x=>'<div class="context-item">'+link(x.name,assetRoute(f,x))+badge(assetState(f,x))+'</div>').join(''):'<small>Нет проблем в выбранной области</small>')+'</section><section class="panel stack"><h2>Последние события</h2>'+(events.length?events.map(e=>'<div class="context-item">'+link(statuses[e.state][1],routeFor(f,'events',e.id))+'<small>'+fmt(e.time)+'</small></div>').join(''):'<small>Нет событий</small>')+link('Журнал событий',routeFor(f,'events'))+'</section></aside>';
}
function equipmentHeading(f,selection) {
  const {asset,point,folder,valid}=selection;
  const gear=(label,route)=>'<a class="button object-gear" href="#'+esc(route)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+uiIcon('settings')+'</a>';
  let state='', settings='';
  if(valid&&asset) {
    state=statePill(point?pointState(f,point):assetState(f,asset));
    if(f.role>=1) settings=point?gear('Настройки точки',assetRoute(f,asset,'settings','points',point.id)):gear('Настройки агрегата',assetRoute(f,asset,'settings','passport'));
  }
  if(valid&&folder) {
    const summary=folderStateSummary(f,visibleAssets(f).filter(a=>foldersPath(f,a.parent).some(x=>x.id===folder.id)));
    state=summary.length?folderStatusPills(summary):'<small>Нет агрегатов</small>';
    if(f.role>=1&&!f.scope) settings=context([
      run('Редактировать',()=>editFolder(f,folder.parent,folder)),
      run('Переместить',()=>moveFolder(f,folder)),
      run('Удалить',()=>deleteFolder(f,folder))
    ],'Настройки папки','settings','object-gear');
  }
  const title=valid&&(point?.name||asset?.name||folder?.name)||'Оборудование';
  const searchable=valid&&!asset;
  const add=searchable&&f.role>=1&&!f.scope?context([
    run('Создать папку',()=>editFolder(f,selection.folderId)),
    run('Создать агрегат',()=>editAsset(f,selection.folderId))
  ],'Добавить объект','plus','toolbar-icon'):'';
  return pageHeader(title,valid?equipmentAddress(f,selection,searchable)+add:'',state+settings);
}
function equipment(f,tail,selection) {
  const [,,,,tab]=tail;
  const {asset:a,point:p,folderId:folder,view,valid}=selection;
  if(!valid) return empty('Объект недоступен.')+link('К оборудованию',routeFor(f,'equipment'));
  const body=a?(view==='settings'?empty('Настройки недоступны для выбранной демо-роли.'):p?pointPage(f,a,p,tab):assetOverview(f,a)):'<div id="equipment-results" class="stack">'+equipmentResults(f,folder)+'</div>';
  return '<div class="stack equipment-page"><div class="stack equipment-body">'+body+'</div></div>';
}
function editFolder(f,parent,folder) {
  dialog(folder?'Редактировать папку':'Создать папку','<div class="emblem-title">'+emblemPicker(folder,'folder')+field('Название','name',folder?.name,'required maxlength="80"')+'</div>',v=>save(()=>{
    firmChange(f,next=>{
      const name=v.name.trim();
      if(!name) throw new Error('Укажите название папки.');
      const emblem=emblemValue(v,'folder');
      if(folder) Object.assign(next.folders.find(x=>x.id===folder.id),{name,emblem});
      else next.folders.push({id:uid(),parent,name,emblem});
    });
    const root=routeFor(f,'equipment');
    if(!folder&&activeRoute===root&&equipmentNavState(f).filter!=='structure') {
      history.pushState(null,'','#'+routeFor(f,'equipment','filter','structure'));
    }
  }));
}
function moveFolder(f,folder) {
  dialog('Переместить папку',select('Куда','parent',folderOptions(f,folder.id),folder.parent)+'<p class="notice">Перемещение ветви может изменить доступ в демонстрационной области.</p>',v=>save(()=>firmChange(f,next=>{next.folders.find(x=>x.id===folder.id).parent=v.parent})));
}
function deleteFolder(f,folder) {
  if(f.assets.some(a=>a.parent===folder.id)||f.folders.some(x=>x.parent===folder.id)) return report('Удалить можно только пустую папку.');
  confirmAction('Удалить папку?',folder.name+' будет удалена.',()=>{
    firmChange(f,next=>{next.folders=next.folders.filter(x=>x.id!==folder.id);if(next.scope===folder.id)next.scope=''});
    if(activeRoute===routeFor(f,'equipment','folder',folder.id)) {
      const destination=folder.parent?routeFor(f,'equipment','folder',folder.parent):routeFor(f,'equipment');
      history.replaceState(null,'','#'+destination);
    }
    notice='';
    render();
  });
}
function passport(a={}) {
  return field('Название','name',a.name,'required maxlength="80"')+field('Тип','type',a.type,'maxlength="80"')+field('Инвентарный номер','serial',a.serial,'maxlength="80"')+emblemPicker(a,'asset');
}
function editAsset(f,parent) {
  dialog('Добавить агрегат',passport(),v=>{
    if(!v.name.trim()) throw new Error('Укажите название.');
    const a={id:uid(),name:v.name.trim(),type:v.type.trim(),serial:v.serial.trim(),emblem:emblemValue(v,'asset'),parent,points:[],rules:{enabled:true,notify:false,confirmations:5,background:.4,hysteresis:.1,repeat:24},config:{interval:15,targets:[]}};
    firmChange(f,next=>next.assets.push(a));
    notice='Агрегат создан';
    go(assetRoute(f,a));
  });
}
function assetOverview(f,a) {
  return '<section class="panel stack"><h2>Паспорт</h2><p>Тип · '+esc(a.type||'—')+'</p><p>Инвентарный номер · '+esc(a.serial||'—')+'</p><p>Расположение · '+esc(pathLabel(f,a))+'</p></section><section class="panel stack"><div class="row spread"><h2>Точки измерения</h2>'+(f.role>=1?link('Добавить точку',assetRoute(f,a,'settings','points','add')):'')+'</div>'+(a.points.length?table(['Точка','Виброскорость, мм/с','Состояние',''],a.points.map(p=>cells(link(p.name,assetRoute(f,a,'point',p.id)),latestValues(f,p)?.V[0]??'—',badge(pointState(f,p)),f.role>=1?context([link('Настройки точки',assetRoute(f,a,'settings','points',p.id)),link('Пороги',assetRoute(f,a,'settings','thresholds',p.id))]):'')).join(''),'compact'):empty('У агрегата пока нет точек.'))+'</section><section class="panel stack"><h2>События агрегата</h2>'+eventPreview(f,a.id)+'</section>';
}
const settingTabs=[['passport','Паспорт'],['points','Точки измерения'],['thresholds','Пороги и уведомления'],['measurement','Настройки измерений'],['move','Перемещение'],['delete','Удаление']];
let draftPoints=[];
function assetSettings(f,a,tab='passport',focus) {
  if(!settingTabs.some(([k])=>k===tab)) tab='passport';
  const destinations=settingTabs.filter(([k])=>k!=='measurement'||f.role>=2).filter(([k])=>k!=='move'||!f.scope);
  if(!destinations.some(([k])=>k===tab)) return empty('Действие недоступно для выбранной демо-роли или области.');
  let body='';
  if(tab==='passport') body=passport(a);
  if(tab==='points') {
    body='<div id="point-editor"></div>';
  }
  if(tab==='thresholds') body='<p class="notice">Условные параметры оценки и уведомлений. Изменения сохраняются как настройки интерфейса.</p>'+table(['Точка','Предупреждение, мм/с','Авария, мм/с'],draftPoints.map(p=>'<tr data-point="'+p.id+'">'+cells(esc(p.name),field('Предупреждение','warn-'+p.id,p.warn,'type="number" min="0" step="any" required'),field('Авария','alarm-'+p.id,p.alarm,'type="number" min="0" step="any" required')).slice(4)).join(''),'compact thresholds')+'<h2>Общие правила оценки</h2>'+check('Оценивать состояние','enabled',a.rules.enabled)+check('Уведомлять при изменении состояния','notify',a.rules.notify)+'<div class="form-grid">'+field('Измерений для подтверждения','confirmations',a.rules.confirmations,'type="number" min="1" required')+field('Фоновый порог, мм/с','background',a.rules.background,'type="number" min="0" step="any" required')+field('Гистерезис, мм/с','hysteresis',a.rules.hysteresis,'type="number" min="0" step="any" required')+field('Повтор, ч','repeat',a.rules.repeat,'type="number" min="1" required')+'</div>';
  if(tab==='measurement') {
    const eligible=f.devices.filter(d=>d.type==='sensor'&&d.model==='WS XYZ'&&draftPoints.some(p=>p.sid===d.id));
    body='<p class="notice">Демо: сохраняется желаемая конфигурация. Передача команд и подтверждение датчиками недоступны.</p>'+field('Желаемый интервал, мин','interval',a.config.interval,'type="number" min="1" max="1440" required')+(eligible.length?eligible.map(d=>check(d.name,'target-'+d.id,a.config.targets.includes(d.id))).join(''):empty('Совместимые назначенные датчики отсутствуют.'))+'<p class="muted">Подтверждённая конфигурация · —</p>';
  }
  if(tab==='move') body=select('Куда','parent',folderOptions(f),a.parent)+'<p class="notice">Точки и история остаются у агрегата. Доступ по ветви в демо может измениться.</p>';
  if(tab==='delete') body='<p>Удаление уничтожит карточку, точки и их условную историю. Назначенные датчики освободятся. События останутся в журнале.</p>'+run('Удалить агрегат',()=>confirmAction('Удалить агрегат?',a.name+' и его точки будут удалены.',()=>{
    firmChange(f,next=>{next.assets=next.assets.filter(x=>x.id!==a.id);next.assignments=next.assignments.filter(x=>x.aid!==a.id);if(next.scope===a.id)next.scope=''});
    notice='Агрегат удалён';
    finishConfig(routeFor(f,'equipment'));
  }),'destructive');
  return body;
}
const newPoint=()=>({id:uid(),name:'',state:'missing',warn:4,alarm:7,history:false,sid:''});
function availableSensor(f,assetId,device,point) {
  if(device.type!=='sensor') return false;
  if(device.id===point.sid) return true;
  const current=assignedTo(f,device.id);
  return (!current||current.aid===assetId)&&!draftPoints.some(x=>x.sid===device.id);
}
function syncPointDraft(form) {
  form.querySelectorAll('#point-editor [data-point]').forEach(row=>{
    const point=draftPoints.find(p=>p.id===row.dataset.point);
    if(!point)return;
    point.name=row.querySelector('[name=point-name]').value;
    const sensor=row.querySelector('[name=point-sensor]');
    if(sensor) point.sid=sensor.value;
  });
}
function drawPointEditor(f,assetId,focus) {
  const node=document.querySelector('#point-editor');
  if(!node) return;
  const devicesFor=point=>[['','Не назначен'],...f.devices.filter(d=>availableSensor(f,assetId,d,point)).map(d=>[d.id,d.name])];
  const rows=draftPoints.map((p,i)=>{
    const name=field('Название','point-name',p.name,'required maxlength="80"');
    const sensor=f.role>=2?select('Датчик','point-sensor',devicesFor(p),p.sid):esc(f.devices.find(d=>d.id===p.sid)?.name||'Не назначен');
    const remove='<button type="button" data-remove="'+esc(p.id)+'" class="destructive" aria-label="Удалить точку '+esc(p.name)+'">'+uiIcon('close')+'</button>';
    return '<tr data-point="'+esc(p.id)+'">'+cells(i+1,name,sensor,remove).slice(4);
  }).join('');
  node.innerHTML=(rows?table(['№','Название точки','Датчик',''],rows,'compact point-table'):'<p class="muted">Добавьте первую точку.</p>')+'<button type="button" id="add-point">Добавить точку</button>';
  node.oninput=()=>{syncPointDraft(node.closest('form'));dirty=true};
  node.onchange=e=>{
    if(e.target.name!=='point-sensor')return;
    syncPointDraft(node.closest('form'));
    node.querySelectorAll('[name=point-sensor]').forEach(select=>{
      const point=draftPoints.find(p=>p.id===select.closest('tr').dataset.point);
      select.innerHTML=devicesFor(point).map(([key,label])=>option(key,label,point.sid)).join('');
    });
    dirty=true;
  };
  node.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>confirmAction('Удалить точку?','При сохранении её история будет удалена, а датчик освободится.',()=>{
    syncPointDraft(node.closest('form'));
    draftPoints=draftPoints.filter(p=>p.id!==button.dataset.remove);
    dirty=true;
    drawPointEditor(f,assetId);
  }));
  node.querySelector('#add-point').onclick=()=>{
    syncPointDraft(node.closest('form'));
    const point=newPoint();
    draftPoints.push(point);
    dirty=true;
    drawPointEditor(f,assetId,point.id);
  };
  if(focus) node.querySelector('[data-point="'+CSS.escape(focus)+'"] input')?.focus();
}
function bindEquipment(f,tail) {
  const [kind,id,view,detail,focus]=tail;
  const a=kind==='asset'?visibleAssets(f).find(x=>x.id===id):null;
  const folder=kind==='folder'?id:'';
  const state=equipmentNavState(f);
  document.querySelectorAll('[data-equipment-filter]').forEach(button=>{
    button.onclick=()=>go(routeFor(f,'equipment','filter',button.dataset.equipmentFilter));
  });
  const search=document.querySelector('#equipment-search');
  function refreshResults(){document.querySelector('#equipment-results').innerHTML=equipmentResults(f,folder)}
  if(search){
    const display=document.querySelector('.address-display'),mode=document.querySelector('.address-search'),toggle=document.querySelector('#equipment-search-open');
    const setSearch=open=>{
      state.searchOpen=open;
      display.hidden=open;
      mode.hidden=!open;
      if(open)search.focus();
      else {
        state.search=search.value='';
        refreshResults();
        toggle.focus();
      }
    };
    toggle.onclick=()=>setSearch(true);
    document.querySelector('#equipment-search-close').onclick=()=>setSearch(false);
    search.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();setSearch(false)}};
    search.oninput=()=>{state.search=search.value;refreshResults()};
  }
  if(a&&view==='point'&&focus==='charts') {
    const p=a.points.find(x=>x.id===detail);
    if(p) stopCharts=bindCharts(f,p);
  }
}
function updateAsset(f,a,tab,v) {
  const current=f.assets.find(x=>x.id===a.id);
  if(tab==='passport'){
    if(!v.name.trim()) throw new Error('Укажите название.');
    Object.assign(current,{name:v.name.trim(),type:v.type.trim(),serial:v.serial.trim(),emblem:emblemValue(v,'asset')});
  }
  if(tab==='move') current.parent=v.parent;
  if(tab==='points'){
    if(draftPoints.some(p=>!p.name.trim())) throw new Error('Укажите название каждой точки.');
    const ids=new Set(draftPoints.map(p=>p.id));
    const removed=current.points.filter(p=>!ids.has(p.id));
    const removedIds=new Set(removed.map(p=>p.id));
    f.assignments=f.assignments.filter(x=>!removedIds.has(x.pid));
    const next=draftPoints.map(({sid,...p})=>({...p,name:p.name.trim()}));
    draftPoints.forEach(p=>{if((assignment(f,p.id)?.sid||'')!==p.sid)detach(f,p.id)});
    draftPoints.forEach(p=>attach(f,current,p,p.sid));
    current.points=next;
    current.config.targets=current.config.targets.filter(sid=>assignedTo(f,sid)?.aid===a.id);
  }
  if(tab==='thresholds'){
    current.points.forEach(p=>{
      const warn=Number(v['warn-'+p.id]), alarm=Number(v['alarm-'+p.id]);
      if(!Number.isFinite(warn)||!Number.isFinite(alarm)||warn<0||alarm<0||warn>=alarm) throw new Error('Аварийный порог должен быть выше предупреждения: '+p.name);
      Object.assign(p,{warn,alarm});
    });
    if(!Number.isInteger(Number(v.confirmations))||Number(v.confirmations)<1||!Number.isFinite(Number(v.background))||Number(v.background)<0||!Number.isFinite(Number(v.hysteresis))||Number(v.hysteresis)<0||!Number.isInteger(Number(v.repeat))||Number(v.repeat)<1)throw new Error('Проверьте общие правила оценки.');
    current.rules={enabled:!!v.enabled,notify:!!v.notify,confirmations:Number(v.confirmations),background:Number(v.background),hysteresis:Number(v.hysteresis),repeat:Number(v.repeat)};
  }
  if(tab==='measurement'&&(!Number.isInteger(Number(v.interval))||Number(v.interval)<1||Number(v.interval)>1440)) throw new Error('Интервал должен быть от 1 до 1440 минут.');
  if(tab==='measurement') current.config={interval:Number(v.interval),targets:f.devices.filter(d=>d.model==='WS XYZ'&&assignedTo(f,d.id)?.aid===a.id&&v['target-'+d.id]).map(d=>d.id)};
}
