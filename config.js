'use strict';
// Shared full-screen configuration sessions. Drafts are deliberately separate from saved demo state.
let configSession=null, configOrigin='';
const firmTabs=[['identity','Данные предприятия'],['coordinates','Координаты на карте'],['access','Доступ']];
const accountTabs=[['profile','Личные данные'],['preferences','Интерфейс'],['security','Безопасность']];
const settingIcons={identity:'firm',coordinates:'locate',access:'user',profile:'user',preferences:'sliders',security:'settings'};
const canManageFirm=f=>f?.role===3&&!f.scope;
const roleChoices=roles.map((n,i)=>[i,n]);
const hasCoordinates=f=>Number.isFinite(f.lat)&&Number.isFinite(f.lon)&&Math.abs(f.lat)<=90&&Math.abs(f.lon)<=180;
const safeLogo=logo=>typeof logo==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(logo);
const firmLogo=f=>safeLogo(f.logo)?'<img class="logo firm-logo" src="'+esc(f.logo)+'" alt="">':'<span class="logo" aria-hidden="true">'+uiIcon('firm')+'</span>';
function configTargetFor(page,f,section,tail,id){
  if(page==='account')return {kind:'account',tab:accountTabs.some(([k])=>k===id)?id:'profile',fallback:entryRoute()};
  if(page!=='workspace'||!f)return null;
  if(section==='settings')return {kind:'firm',f,tab:'identity',fallback:routeFor(f)};
  if(section==='equipment'&&tail[0]==='asset'&&tail[2]==='settings'&&f.role>=1){
    const a=visibleAssets(f).find(a=>a.id===tail[1]);
    if(a)return {kind:'asset',f,a,tab:tail[3]||'passport',focus:tail[4],fallback:assetRoute(f,a)};
  }
  return null;
}
function allowedTabs(s){
  return s.kind==='asset'?settingTabs.filter(([k])=>(k!=='measurement'||s.f.role>=2)&&(k!=='move'||!s.f.scope)):s.kind==='firm'?firmTabs:accountTabs;
}
function createConfig(target){
  const session={...target,origin:configOrigin&&configOrigin!==activeRoute?configOrigin:target.fallback,forms:{},invalid:{},expandedMemberships:new Set(),logo:target.f?.logo||'',memberships:structuredClone(target.f?.memberships||[]),accounts:structuredClone(data.accounts),focusOnce:target.focus,simRole:currentAccountId===ownerAccountId?target.f?.role:undefined,simScope:currentAccountId===ownerAccountId?target.f?.scope:undefined};
  if(target.kind==='asset'){
    draftPoints=structuredClone(target.a.points).map(p=>({...p,sid:assignment(target.f,p.id)?.sid||''}));
    if(target.focus==='add'){const point=newPoint();draftPoints.push(point);session.focus=point.id;session.focusOnce=point.id;dirty=true;}
  }
  if(!allowedTabs(session).some(([k])=>k===session.tab))session.tab=allowedTabs(session)[0][0];
  configOrigin='';
  return session;
}
function configPage(target){
  if(!configSession)configSession=createConfig(target);
  const s=configSession,tabs=allowedTabs(s);
  const isAsset=s.kind==='asset';
  const title=isAsset?'Настройки агрегата · '+s.a.name:s.kind==='firm'?s.f.name:'Личный аккаунт';
  const tabTitle=tabs.find(([k])=>k===s.tab)?.[1]||'Настройки';
  const body=isAsset?assetSettings(s.f,s.a,s.tab,s.focus):s.kind==='firm'?firmConfigBody(s):accountConfigBody(s);
  const point=isAsset&&s.focus?draftPoints.find(p=>p.id===s.focus):null;
  const icon=s.kind==='firm'?firmLogo(s.f):'<span class="logo" aria-hidden="true">'+uiIcon('user')+'</span>';
  const header=isAsset?
    '<header class="config-top"><div><small>WEB Monitor</small><h1>'+esc(title)+'</h1>'+(point?'<small>Точка: '+esc(point.name||'Новая точка')+'</small>':'')+'</div><div class="row">'+run('Сохранить',()=>saveConfig(),'primary')+run('× Закрыть',()=>requestConfigClose(),'config-close')+'</div></header>':
    '<header class="settings-header"><div class="settings-brand">'+icon+'<span>Настройки</span></div><div class="settings-heading"><h1>'+esc(title)+'</h1></div></header>';
  const navigation='<nav class="setting-nav" aria-label="Разделы настроек">'+tabs.map(([k,n])=>run(n,()=>switchConfigTab(k),k===s.tab?'active':'',isAsset?'':settingIcons[k])).join('')+'</nav>'+
    '<div class="setting-select">'+select('Раздел настроек','config-tab',tabs,s.tab)+'</div>';
  const footer=isAsset?'':'<footer class="settings-footer"><button type="submit" class="primary">Сохранить и выйти</button></footer>';
  return '<div class="configurator'+(isAsset?'':' settings-config')+'">'+header+'<div class="config-layout">'+navigation+
    '<main class="config-main"><form id="config-form" class="panel stack" data-tab="'+s.tab+'" novalidate><h2>'+esc(tabTitle)+'</h2>'+body+footer+'</form></main></div></div>';
}
function firmConfigBody(s){
  const f=s.f,admin=canManageFirm(f);
  if(s.tab==='identity'){
    const logo=(safeLogo(s.logo)?'<img class="logo-preview" src="'+esc(s.logo)+'" alt="Логотип">':'<span class="logo-preview logo-placeholder" aria-hidden="true">'+uiIcon('firm')+'</span>');
    const fields=field('Полное наименование','fullName',f.fullName,'maxlength="160"')+
      field('Сокращённое название','name',f.name,'required maxlength="80"')+
      '<div class="settings-row"><span id="firm-logo-label">Логотип</span><div class="firm-logo-editor">'+logo+
      '<div class="stack"><input id="logo-upload" type="file" aria-labelledby="firm-logo-label" aria-describedby="firm-logo-help" accept="image/png,image/jpeg,image/webp,image/gif">'+
      '<small id="firm-logo-help">Демо-изображение до 512 КБ</small>'+
      (s.logo?run('Удалить логотип',()=>{captureConfig();s.logo='';dirty=true;render()}):'')+'</div></div></div>'+
      field('ЕДРПОУ (ОКПО)','code',f.code,'maxlength="24"')+
      field('Основной вид деятельности','activity',f.activity,'maxlength="160"')+
      field('Электронная почта для официальной связи','email',f.email,'type="email" maxlength="160"')+
      select('Демо-канал','channels',[['Журнал','Журнал'],['Журнал + макет почты','Журнал + макет почты']],f.channels);
    const hint=admin?'Используйте только вымышленные данные.':'Редактирование доступно администратору предприятия.';
    return '<p class="notice">'+hint+'</p><fieldset class="settings-group"'+(admin?'':' disabled')+'>'+fields+'</fieldset>'+
      (admin?'<div class="settings-actions">'+run('Удалить предприятие',()=>requestFirmDeletion(s),'destructive')+'</div>':'');
  }
  if(s.tab==='coordinates'){
    if(!admin)return empty('Точные координаты доступны администратору предприятия в демонстрации.');
    return field('Адрес','address',f.address,'maxlength="160"')+
      '<input type="hidden" name="lat" value="'+esc(f.lat??'')+'"><input type="hidden" name="lon" value="'+esc(f.lon??'')+'">'+
      '<p class="notice">Нажмите на карту, чтобы поставить булавку. Чтобы уточнить место, перетащите её.</p>'+
      '<div id="coordinate-map" class="geo-picker"><div class="geo-canvas" aria-label="Карта выбора местоположения"></div>'+
      '<div class="geo-picker-controls">'+companyMapButton('coordinate-locate','Моё местоположение','locate','hidden')+
      companyMapButton('coordinate-zoom-in','Приблизить','plus')+companyMapButton('coordinate-zoom-out','Отдалить','minus')+'</div>'+
      '<p class="geo-status" role="status"></p>'+geoAttribution()+'</div>'+
      '<div class="row geo-picker-actions"><button type="button" id="coordinate-center">Поставить в центре карты</button><button type="button" id="clear-coordinates">Убрать маркер</button><span id="coordinate-message" role="status"></span></div>';

  }
  const demo=currentAccountId!==ownerAccountId?'':'<details class="firm-disclosure firm-demo"'+(s.demoExpanded?' open':'')+'><summary><strong>Демонстрация прав</strong><span class="firm-chevron" aria-hidden="true"></span></summary><div class="settings-group"><p class="notice">Режим просмотра в демо.</p>'+select('Демо-роль','simRole',roleChoices,s.simRole)+select('Демо-область','simScope',scopeChoices(f,s.simScope),s.simScope)+'</div></details>';
  if(!admin)return '<p class="notice">Управление доступом доступно администратору предприятия.</p>'+demo;
  return membershipsView(s)+'<div class="row invite-row">'+field('Email для приглашения','inviteEmail',s.inviteEmail||'','type="email" maxlength="160" placeholder="user@example.invalid"')+run('Пригласить',()=>inviteAccount(),'primary')+'</div><p class="notice">В демо приглашения сохраняются локально. Письма не отправляются.</p>'+demo;
}
function requestFirmDeletion(s){
  const name=s.f.name;
  confirmAction('Удалить предприятие «'+name+'»?',
    'Оборудование, устройства, события и связи с аккаунтами этого предприятия будут удалены из демоданных браузера. Несохранённые изменения будут потеряны.',
    ()=>{
      commit(next=>{
        if(!canManageFirm(accessibleFirms(next).find(f=>f.id===s.f.id)))throw new Error('Предприятие недоступно для удаления.');
        next.firms=next.firms.filter(f=>f.id!==s.f.id);
      },true);
      notice='Предприятие удалено';
      finishConfig(entryRoute());
    },'Удалить предприятие');
}
function scopeChoices(f,scope=''){
  const choices=[['','Всё предприятие'],...folderOptions(f).slice(1),...f.assets.map(a=>[a.id,'Агрегат · '+pathLabel(f,a)])];
  if(scope&&!choices.some(([k])=>k===scope))choices.push([scope,'Объект недоступен']);
  return choices;
}
function membershipsView(s){
  const rows=s.memberships.map(m=>{
    const a=s.accounts.find(x=>x.id===m.accountId)||{};
    const key=m.accountId,owner=key===ownerAccountId;
    const fullName=[a.firstName,a.lastName].filter(Boolean).join(' ')||a.email||'Аккаунт';
    const initials=[a.firstName,a.lastName].filter(Boolean).map(n=>Array.from(n.trim())[0]||'').join('').toLocaleUpperCase();
    const readonly=(label,value)=>'<div class="settings-row"><span>'+label+'</span><span>'+esc(value||'—')+'</span></div>';
    const remove=owner||key===currentAccountId?'':run('Удалить доступ',()=>{
      confirmAction('Удалить доступ для «'+fullName+'»?',
        'Связь с предприятием будет удалена после сохранения настроек. Личный аккаунт сохранится.',
        ()=>{
          captureConfig();
          s.memberships=s.memberships.filter(x=>x.accountId!==key);
          s.expandedMemberships.delete(key);
          dirty=true;
          render();
        },'Удалить доступ');
    },'destructive');
    return '<details class="firm-disclosure membership-card" data-membership="'+esc(key)+'"'+(s.expandedMemberships.has(key)?' open':'')+'>'+
      '<summary><span class="membership-avatar" aria-hidden="true">'+(initials?esc(initials):uiIcon('user'))+'</span>'+
      '<strong class="membership-name">'+esc(fullName)+'</strong>'+
      '<span class="membership-role">'+esc(roles[m.role]||'—')+'</span><span class="firm-chevron" aria-hidden="true"></span></summary>'+
      '<div class="settings-group membership-body">'+
      (m.pending?'<p class="notice">Приглашение ожидает принятия</p>':'')+
      readonly('Телефон',a.phone)+readonly('Электронная почта',a.email)+field('Должность','pos-'+esc(key),m.position,'maxlength="80"')+
      (owner?readonly('Область доступа','Всё предприятие'):
        select('Уровень полномочий','role-'+esc(key),roleChoices,m.role)+select('Область доступа','scope-'+esc(key),scopeChoices(s.f,m.scope),m.scope))+
      (remove?'<div class="membership-actions">'+remove+'</div>':'')+'</div></details>';
  });
  return rows.length?'<div class="firm-memberships">'+rows.join('')+'</div>':empty('Нет связанных аккаунтов');
}
function accountConfigBody(s){
  const a=s.accounts.find(a=>a.id===currentAccountId);
  if(s.tab==='profile')return '<p class="notice">Личные данные демо-аккаунта. Используйте вымышленные сведения.</p><div class="settings-group">'+field('Имя','firstName',a.firstName,'required maxlength="80"')+field('Фамилия','lastName',a.lastName,'maxlength="80"')+field('Телефон','phone',a.phone,'type="tel" maxlength="40"')+field('Электронная почта','email',a.email,'type="email" maxlength="160"')+'</div>';
  if(s.tab==='preferences')return '<div class="settings-group">'+select('Тема','theme',[['light','Светлая'],['dark','Тёмная'],['system','Как в системе']],data.preferences.theme)+select('Язык','language',[['ru','Русский']],'ru')+'</div>';
  return '<p class="notice">Вход и доступ в прототипе работают в демонстрационном режиме. Реальная авторизация и восстановление пароля не подключены.</p><div class="settings-actions">'+run('Сбросить демоданные',()=>confirmAction('Сбросить демоданные?','Локальные изменения во всех предприятиях будут заменены исходным набором.',()=>{const next=initialState();next.preferences=structuredClone(data.preferences);put(DATA_KEY,JSON.stringify(next));data=next;notice='Демоданные сброшены';finishConfig('enterprises')},'Сбросить'),'destructive')+'</div>';
}
function captureConfig(){
  const s=configSession,form=document.querySelector('#config-form');
  if(!s||!form)return;
  const v=formValues(form);
  s.invalid[s.tab]=!form.checkValidity();
  if(s.kind==='asset'&&s.tab==='points') {syncPointDraft(form);s.forms.points={};return}
  if(s.kind==='firm'&&s.tab==='access'){
    if(currentAccountId===ownerAccountId){s.simRole=Number(v.simRole);s.simScope=v.simScope}
    s.inviteEmail=v.inviteEmail||'';
    s.expandedMemberships=new Set([...form.querySelectorAll('details[data-membership][open]')].map(el=>el.dataset.membership));
    s.demoExpanded=!!form.querySelector('.firm-demo[open]');
    for(const m of s.memberships){
      const k=m.accountId;
      if(('pos-'+k) in v)m.position=v['pos-'+k];
      if(('role-'+k) in v)m.role=Number(v['role-'+k]);
      if(('scope-'+k) in v)m.scope=v['scope-'+k];
    }
    // Unsubmitted invitation is not a membership.
    return;
  }
  s.forms[s.tab]=v;
}
function restoreConfig(form,values){
  if(!values)return;
  for(const el of form.elements){
    if(!el.name||el.type==='file'||el.disabled)continue;
    if(el.type==='checkbox')el.checked=!!values[el.name];
    else if(Object.hasOwn(values,el.name))el.value=values[el.name];
  }
}
function switchConfigTab(tab){
  if(tab===configSession.tab||!allowedTabs(configSession).some(([k])=>k===tab))return;
  captureConfig();
  configSession.tab=tab;
  render();
}
function bindConfigurator(){
  const s=configSession,form=document.querySelector('#config-form');
  if(!s||!form)return;
  document.querySelector('[name=config-tab]').onchange=e=>switchConfigTab(e.target.value);
  if(s.kind==='asset'&&s.tab==='points'){
    drawPointEditor(s.f,s.a.id,s.focusOnce);
  } else {
    if(!(s.kind==='firm'&&s.tab==='access'))restoreConfig(form,s.forms[s.tab]);
    if(s.kind==='asset'&&s.tab==='thresholds'&&s.focusOnce)form.querySelector('[data-point="'+CSS.escape(s.focusOnce)+'"] input')?.focus();
  }
  bindEmblemPickers(form);
  s.focusOnce=null;
  form.oninput=()=>{dirty=true};
  form.onchange=e=>{
    dirty=true;
    const card=e.target.closest('[data-membership]');
    if(card&&e.target.name==='role-'+card.dataset.membership)card.querySelector('.membership-role').textContent=roles[Number(e.target.value)];
  };
  form.onsubmit=e=>{e.preventDefault();saveConfig()};
  if(s.kind==='firm'&&s.tab==='identity'&&canManageFirm(s.f)){
    const input=document.querySelector('#logo-upload');
    input.onchange=()=>{
      const file=input.files?.[0];
      if(!file)return;
      if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>512*1024){report('Выберите PNG, JPEG, WebP или GIF до 512 КБ.');input.value='';return}
      const reader=new FileReader();
      reader.onload=()=>{if(configSession!==s)return;if(!safeLogo(reader.result))return report('Изображение не поддерживается.');if(s.tab==='identity')captureConfig();s.logo=reader.result;dirty=true;if(s.tab==='identity')render()};
      reader.onerror=()=>report('Не удалось прочитать изображение.');
      reader.readAsDataURL(file);
    };
  }
  if(s.kind==='firm'&&s.tab==='coordinates'&&canManageFirm(s.f))bindCoordinates(form);
}
let coordinateMap;
function releaseCoordinateMap() {
  coordinateMap?.destroy();
  coordinateMap=undefined;
}
function bindCoordinates(form) {
  const root=form.querySelector('#coordinate-map');
  if(!root)return;
  const lat=form.elements.lat,lon=form.elements.lon;
  const clear=form.querySelector('#clear-coordinates');
  const center=form.querySelector('#coordinate-center');
  const locate=form.querySelector('#coordinate-locate');
  const message=form.querySelector('#coordinate-message');
  const current=()=>({lat:lat.value===''?null:Number(lat.value),lon:lon.value===''?null:Number(lon.value)});
  const saved=current(),hasSaved=hasCoordinates(saved);
  const map=coordinateMap=new GeoMap(root.querySelector('.geo-canvas'),root.querySelector('.geo-status'),{
    style:'detail',
    center:hasSaved?[saved.lon,saved.lat]:ukraineCamera.center,
    zoom:hasSaved?12:ukraineCamera.zoom
  });
  function draw(){
    const point=current();
    clear.disabled=!hasCoordinates(point);
    if(!hasCoordinates(point)){map.trimMarkers(new Set());return}
    if(!map.map)return;
    const pin=document.createElement('div');
    pin.className='geo-location-pin';
    pin.setAttribute('aria-label','Булавка предприятия');
    pin.innerHTML=uiIcon('locate');
    const marker=map.marker('location',[point.lon,point.lat],pin,{draggable:true,anchor:'center'});
    marker.off('dragend',drag);
    marker.on('dragend',drag);
  }
  function drag(event){choose(event.target.getLngLat())}
  function choose(point){
    lat.value=String(Math.round(point.lat*1e6)/1e6);
    lon.value=String(Math.round(point.wrap().lng*1e6)/1e6);
    dirty=true;
    message.textContent='Местоположение изменено.';
    draw();
  }
  center.disabled=true;
  center.onclick=()=>{if(map.map)choose(map.map.getCenter())};
  clear.onclick=()=>{
    lat.value='';lon.value='';dirty=true;
    message.textContent='Местоположение удалено.';
    draw();
  };
  form.querySelector('#coordinate-zoom-in').onclick=()=>map.map?.zoomIn();
  form.querySelector('#coordinate-zoom-out').onclick=()=>map.map?.zoomOut();
  locate.hidden=!navigator.geolocation;
  locate.disabled=true;
  locate.onclick=()=>{
    locate.disabled=true;
    message.textContent='Определение местоположения…';
    navigator.geolocation.getCurrentPosition(position=>{
      if(map.destroyed)return;
      locate.disabled=false;
      const {longitude,latitude}=position.coords;
      map.move([longitude,latitude],13);
      message.textContent='Местоположение найдено. Установите булавку на карте.';
    },()=>{
      if(map.destroyed)return;
      locate.disabled=false;
      message.textContent='Геолокация недоступна. Выберите место на карте.';
    },{timeout:10000,maximumAge:60000});
  };
  map.ready.then(ready=>{
    if(!ready||map.destroyed)return;
    center.disabled=false;
    locate.disabled=false;
    map.map.on('click',event=>choose(event.lngLat));
    draw();
  });
  draw();
}
function inviteAccount(){
  const s=configSession,form=document.querySelector('#config-form'),input=form.elements.inviteEmail,email=input.value.trim().toLowerCase();
  if(!email||!input.checkValidity()){input.reportValidity();return report('Укажите демонстрационный email приглашения.')}
  captureConfig();
  let a=s.accounts.find(a=>a.email?.toLowerCase()===email);
  if(a&&s.memberships.some(m=>m.accountId===a.id))return report('Этот аккаунт уже связан с предприятием.');
  if(!a){a={id:uid(),firstName:'',lastName:'',phone:'',email};s.accounts.push(a)}
  s.memberships.push({accountId:a.id,position:'',role:0,scope:'',pending:true});
  s.expandedMemberships.add(a.id);
  s.inviteEmail='';s.invalid.access=false;dirty=true;render();
  report('Приглашение добавлено в черновик. Письмо не отправляется.');
}
function finishConfig(route){
  const destination=route||configSession?.origin||'enterprises';
  configSession=null;configOrigin='';draftPoints=[];dirty=false;
  history.replaceState(null,'','#'+destination);
  render();
}
function requestConfigClose(destination){
  const s=configSession;if(!s)return;
  if(!dirty)return finishConfig(destination);
  const modal=document.querySelector('#modal');
  modal.innerHTML='<div class="stack"><div class="row spread"><h2>Несохранённые изменения</h2><button type="button" id="cancel-close" aria-label="Отмена">×</button></div><p>Сохранить изменения перед выходом?</p><div class="row"><button type="button" class="primary" id="save-close">Сохранить</button><button type="button" class="destructive" id="discard-close">Выйти без сохранения</button><button type="button" id="continue-config">Продолжить редактирование</button></div></div>';
  modal.querySelector('#save-close').onclick=()=>{modal.close();saveConfig(destination)};
  modal.querySelector('#discard-close').onclick=()=>{modal.close();finishConfig(destination)};
  modal.querySelector('#continue-config').onclick=modal.querySelector('#cancel-close').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
}
function saveConfig(destination){
  const s=configSession;if(!s)return;
  captureConfig();
  let failing=s.tab;
  try{
    const bad=Object.keys(s.invalid).find(k=>s.invalid[k]);
    if(bad){failing=bad;throw new Error('Проверьте обязательные поля и формат значений.')}
    if(s.kind==='asset'){
      commit(next=>{
        const f=next.firms.find(x=>x.id===s.f.id),a=f.assets.find(x=>x.id===s.a.id);
        if(!a)throw new Error('Агрегат больше недоступен.');
        for(const tab of ['passport','points','thresholds','measurement','move']){
          if(!Object.hasOwn(s.forms,tab))continue;
          failing=tab;
          let v=s.forms[tab];
          if(tab==='thresholds'){v={...v};for(const p of a.points){v['warn-'+p.id]??=p.warn;v['alarm-'+p.id]??=p.alarm}}
          updateAsset(f,a,tab,v);
        }
      });
    }
    if(s.kind==='firm'){
      const admin=canManageFirm(s.f);
      commit(next=>{
        const f=next.firms.find(x=>x.id===s.f.id);
        if(admin){
          const v=s.forms.identity;
          if(v){failing='identity';if(!v.name.trim())throw new Error('Укажите сокращённое название.');Object.assign(f,{name:v.name.trim(),fullName:v.fullName.trim(),code:v.code.trim(),activity:v.activity.trim(),email:v.email.trim(),channels:v.channels,logo:s.logo})}
          const p=s.forms.coordinates;
          if(p){failing='coordinates';const lat=p.lat===''?null:Number(p.lat),lon=p.lon===''?null:Number(p.lon);if((lat!==null||lon!==null)&&!hasCoordinates({lat,lon}))throw new Error('Укажите обе корректные координаты или оставьте оба поля пустыми.');Object.assign(f,{address:p.address.trim(),lat,lon})}
          f.memberships=structuredClone(s.memberships);next.accounts=structuredClone(s.accounts);
        }
        if(s.simRole!==undefined){f.role=s.simRole;f.scope=s.simScope||''}
      });
    }
    if(s.kind==='account'){
      commit(next=>{
        const a=next.accounts.find(x=>x.id===currentAccountId),v=s.forms.profile;
        if(v){failing='profile';if(!v.firstName.trim())throw new Error('Укажите имя.');const email=v.email.trim().toLowerCase();if(email&&next.accounts.some(x=>x.id!==a.id&&x.email?.toLowerCase()===email))throw new Error('Email уже связан с другим аккаунтом.');Object.assign(a,{firstName:v.firstName.trim(),lastName:v.lastName.trim(),phone:v.phone.trim(),email});if(a.id===ownerAccountId)next.profile=[a.firstName,a.lastName].filter(Boolean).join(' ')}
        if(s.forms.preferences) next.preferences.theme=s.forms.preferences.theme;
      });
      theme();
    }
    notice='';
    finishConfig(destination);
  }catch(err){
    s.tab=failing;
    render();
    report(err.message);
    document.querySelector('#config-form')?.reportValidity();
  }
}
