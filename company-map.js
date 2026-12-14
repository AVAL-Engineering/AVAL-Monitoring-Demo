'use strict';

function companyMapButton(id,label,icon,extra='') {
  return '<button type="button" id="'+id+'" class="company-map-control" aria-label="'+label+'" title="'+label+'" '+extra+'>'+uiIcon(icon)+'</button>';
}

function companyMapMarkup() {
  return '<section id="company-map" data-mode="background" aria-label="Карта предприятий">'+
    '<div class="geo-canvas" aria-label="Географическая карта"></div><div class="geo-shield" aria-hidden="true"></div>'+
    '<div class="company-map-top"><div class="company-map-left"><div class="company-map-search">'+
    searchBox('map-company-search','Поиск на карте','Название или адрес',companySearch)+companyFilterControl('map-company-filter')+
    '</div>'+companyMapButton('company-map-reset','Сбросить поиск и фильтр','close','data-company-clear hidden')+'</div>'+
    '<div class="geo-mode-controls">'+
    context([['auto','Автоматически'],['light','Светлая'],['dark','Тёмная'],['detail','Подробная']].map(([key,title])=>
      '<label class="company-menu-choice"><input type="radio" name="geo-style" value="'+key+'" '+(key==='auto'?'checked':'')+'>'+title+'</label>'
    ),'Стиль карты','equipment','company-map-control geo-style-toggle')+
    companyMapButton('company-map-full','На весь экран','maximize')+'</div></div>'+
    '<div class="company-map-zoom" aria-label="Масштаб карты">'+companyMapButton('company-map-zoom-in','Приблизить','plus')+companyMapButton('company-map-zoom-out','Отдалить','minus')+'</div>'+
    '<div class="company-map-info" hidden></div><p class="geo-status" role="status"></p>'+geoAttribution()+'</section>';
}

const pinOutline = 'M18 3C10.27 3 4 9.27 4 17c0 8 6.9 18.5 14 26 7.1-7.5 14-18 14-26C32 9.27 25.73 3 18 3Z';
const pinShape = '<svg class="geo-pin-shape" viewBox="0 0 36 43" aria-hidden="true"><path class="geo-pin-halo" d="'+pinOutline+'"/><path class="geo-pin-body" d="'+pinOutline+'"/></svg>';
let rememberedCompanyCamera;

function bindCompanyMap(onSelect) {
  const root=document.querySelector('#company-map');
  const content=document.querySelector('.company-content');
  const aperture=document.querySelector('#company-map-slot');
  const info=root.querySelector('.company-map-info');
  const fullscreen=root.querySelector('#company-map-full');
  const styleControl=root.querySelector('.geo-style-toggle');
  let rows=[],selected,opened=false,full=false,manualStyle='auto';
  let rect=null,markerGroups=[],fingerprint='',infoFingerprint='',lastFocus=null;
  const map=new GeoMap(root.querySelector('.geo-canvas'),root.querySelector('.geo-status'),{
    ...rememberedCompanyCamera,
    zoom:rememberedCompanyCamera?.zoom??(innerWidth<600?4.45:ukraineCamera.zoom),
    padding:{top:0,left:0,right:0,bottom:Math.round(innerHeight*.35)},
    style:document.documentElement.dataset.theme
  });

  function activeStyle() {
    return full&&manualStyle!=='auto'?manualStyle:document.documentElement.dataset.theme;
  }
  function measure() {
    const box=aperture.getBoundingClientRect();
    rect=full?{left:0,top:0,right:innerWidth,bottom:innerHeight}:{
      left:Math.max(0,box.left),right:Math.min(innerWidth,box.right),
      top:Math.min(innerHeight,Math.max(0,box.top)),bottom:Math.min(innerHeight,Math.max(0,box.bottom))
    };
    const visible=full||opened&&rect.bottom-rect.top>35;
    root.classList.toggle('geo-visible',visible);
    for(const side of ['left','right','top','bottom'])root.style.setProperty('--geo-'+side,rect[side]+'px');
    for(const group of markerGroups){
      const element=map.markers.get(group.key)?.getElement();
      if(!element||!map.map)continue;
      const point=map.map.project(group.coords);
      const markerY = point.y - (group.firms.length===1 ? 25 : 0);
      const reachable=visible&&point.x>=rect.left&&point.x<=rect.right&&markerY>=rect.top&&markerY<=rect.bottom;
      element.tabIndex=reachable?0:-1;
      if(!reachable)element.setAttribute('aria-hidden','true');
      else element.removeAttribute('aria-hidden');
    }
  }
  function screenCenter(){
    measure();
    const bottom=full?rect.bottom:Math.min(innerHeight,Math.max(rect.bottom,rect.top+innerHeight*.31));
    return {x:(rect.left+rect.right)/2,y:(rect.top+bottom)/2};
  }
  function refreshMarkers(){
    if(!map.map)return;
    const radius=map.map.getZoom()<16?42:0;
    markerGroups=[];
    for(const firm of rows.filter(hasCoordinates).sort((a,b)=>a.id.localeCompare(b.id))){
      const coords=[firm.lon,firm.lat];
      const point=map.map.project(coords);
      const group=markerGroups.find(group=>Math.hypot(group.point.x-point.x,group.point.y-point.y)<radius);
      if(group){
        const count=group.firms.length;
        group.firms.push(firm);
        group.coords=group.coords.map((value,i)=>(value*count+coords[i])/(count+1));
        group.point=map.map.project(group.coords);
      }else markerGroups.push({firms:[firm],coords,point});
    }
    const keys=new Set();
    for(const group of markerGroups){
      const [firm]=group.firms;
      const clustered=group.firms.length>1;
      group.key=JSON.stringify(group.firms.map(f=>f.id));
      keys.add(group.key);
      let element=map.markers.get(group.key)?.getElement();
      if(!element){
        element=document.createElement('button');
        element.type='button';
        element.className='geo-marker '+(clustered?'geo-cluster':'geo-single');
        element.onclick=event=>{
          event.stopPropagation();
          const current=markerGroups.find(g=>g.key===group.key);
          if(!current)return;
          if(clustered){
            const points=current.firms.map(f=>map.map.project([f.lon,f.lat]));
            let separation=Infinity;
            for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
              const distance=Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y);
              if(distance>0)separation=Math.min(separation,distance);
            }
            const increment=Number.isFinite(separation)?Math.max(1,Math.ceil(Math.log2(52/separation))):3;
            map.move(current.coords,Math.min(17,map.map.getZoom()+increment),screenCenter());
          }else onSelect(current.firms[0].id);
        };
      }
      const label=clustered?'Предприятий в группе: '+group.firms.length:firm.name;
      const state = worstTechnicalState(group.firms.map(f=>f.mapState));
      const description = state ? statuses[state][1] : 'Нет доступного оборудования';
      element.title = label + ' · ' + description;
      element.setAttribute('aria-label',label);
      element.setAttribute('aria-description',description);
      element.setAttribute('aria-pressed',String(group.firms.some(f=>f.id===selected?.id)));
      element.dataset.state = state ?? 'neutral';
      const logo = clustered ? String(group.firms.length) : firmLogo(firm);
      if(element.dataset.icon!==logo){
        element.innerHTML = clustered ? logo : pinShape + '<span class="geo-pin-logo">'+logo+'</span>';
        element.dataset.icon = logo;
      }
      map.marker(group.key,group.coords,element,{anchor:clustered?'center':'bottom'});
    }
    map.trimMarkers(keys);
    measure();
  }
  function updateInfo() {
    const firm=full&&selected&&hasCoordinates(selected)?selected:null;
    const key=firm?JSON.stringify([firm.id,firm.name,firm.address,firm.total,firm.ok,firm.warn,firm.alarm,firm.logo]):'';
    if(key===infoFingerprint)return;
    infoFingerprint=key;
    info.hidden=!firm;
    if(!firm){info.innerHTML='';return}
    const metrics=[['Агрегаты',firm.total,''],['Норма',firm.ok,'ok'],['Предупр.',firm.warn,'warn'],['Аварии',firm.alarm,'danger']];
    info.innerHTML='<div class="company-map-info-heading">'+firmLogo(firm)+'<div><h2>'+esc(firm.name)+'</h2>'+(firm.address?'<small>'+esc(firm.address)+'</small>':'')+'</div>'+
      companyMapButton('company-map-info-close','Снять выделение предприятия','close')+'</div>'+
      '<dl>'+metrics.map(([label,count,tone])=>'<div><dt>'+label+'</dt><dd class="'+tone+'">'+count+'</dd></div>').join('')+'</dl>'+
      link('Перейти на предприятие',routeFor(firm),'button primary company-map-enter');
    info.querySelector('#company-map-info-close').onclick=()=>{onSelect('');fullscreen.focus({preventScroll:true})};
  }
  function updateMode() {
    root.dataset.mode=full?'full':opened?'expanded':'background';
    aperture.classList.toggle('expanded',opened);
    content.inert=full;
    const footer=document.querySelector('.app-footer');
    if(footer)footer.inert=full;
    root.setAttribute('role',full?'dialog':'region');
    if(full)root.setAttribute('aria-modal','true');
    else root.removeAttribute('aria-modal');
    document.documentElement.classList.toggle('geo-modal-open',full);
    const canvas=map.map?.getCanvas();
    if(canvas)canvas.tabIndex=full||opened?0:-1;
    if(map.map){
      const touch=matchMedia('(pointer:coarse)').matches;
      map.map.dragPan[full||opened&&!touch?'enable':'disable']();
    }
    map.map?.scrollZoom[full?'enable':'disable']();
    map.map?.touchZoomRotate[full?'enable':'disable']();
    map.map?.touchZoomRotate.disableRotation();
    fullscreen.setAttribute('aria-label',full?'Выйти из полноэкранного режима':'На весь экран');
    fullscreen.title=fullscreen.getAttribute('aria-label');
    fullscreen.innerHTML=uiIcon(full?'minimize':'maximize');
    map.setStyle(activeStyle());
    measure();
    updateInfo();
  }
  function setFull(value) {
    if(full===value)return;
    if(value)lastFocus=document.activeElement;
    root.querySelectorAll('details[open]').forEach(details=>details.open=false);
    document.querySelector('#company-row-menu:popover-open')?.hidePopover();
    full=value;
    updateMode();
    if(value)root.querySelector('#map-company-search').focus({preventScroll:true});
    else (lastFocus?.isConnected?lastFocus:document.querySelector('#company-map-toggle'))?.focus({preventScroll:true});
  }

  fullscreen.onclick=()=>setFull(!full);
  root.querySelectorAll('[name=geo-style]').forEach(input=>input.onchange=()=>{
    manualStyle=input.value;
    input.closest('details').open=false;
    styleControl.focus({preventScroll:true});
    map.setStyle(activeStyle());
  });
  root.querySelector('#company-map-zoom-in').onclick=()=>map.map?.zoomIn();
  root.querySelector('#company-map-zoom-out').onclick=()=>map.map?.zoomOut();
  root.addEventListener('keydown',event=>{
    if(!full)return;
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      const menu=root.querySelector('details[open]');
      if(menu){menu.open=false;menu.querySelector('summary').focus()}
      else setFull(false);
    }
    if(event.key==='Tab'){
      const focusable=[...root.querySelectorAll('button,input,a,summary,[tabindex="0"]')].filter(el=>el.tabIndex>=0&&el.getClientRects().length&&!el.closest('[aria-hidden=true]'));
      const first=focusable[0],last=focusable.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
      if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
    }
  });

  const observer=new ResizeObserver(measure);
  observer.observe(aperture);
  const themeObserver=new MutationObserver(()=>map.setStyle(activeStyle()));
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('scroll',measure,{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  map.ready.then(ready=>{
    if(!ready||map.destroyed)return;
    map.map.on('moveend',refreshMarkers);
    map.map.on('move',measure);
    map.map.on('click',()=>onSelect(''));
    refreshMarkers();
    updateMode();
  });
  return {
    update(nextRows,selection,open){
      const wasOpen=opened;
      rows=nextRows.map(f=>({...f,mapState:worstTechnicalState(priority.filter(state=>f[state]>0))}));
      selected=selection;
      opened=open;
      const key=JSON.stringify(rows.filter(hasCoordinates).map(f=>[f.id,f.lat,f.lon,f.name,f.logo,f.mapState]).sort((a,b)=>a[0].localeCompare(b[0])));
      if(key!==fingerprint){fingerprint=key;refreshMarkers()}
      else for(const group of markerGroups)map.markers.get(group.key)?.getElement().setAttribute('aria-pressed',String(group.firms.some(f=>f.id===selected?.id)));
      if(wasOpen!==opened)updateMode();
      else updateInfo();
    },
    focusFirm(id){
      const firm=rows.find(f=>f.id===id&&hasCoordinates(f));
      if(firm)map.ready.then(ok=>{
        if(ok&&!map.destroyed)map.move([firm.lon,firm.lat],Math.max(11,map.map.getZoom()),screenCenter());
      });
    },
    disconnect(){
      if(map.map)rememberedCompanyCamera={center:map.map.getCenter().toArray(),zoom:map.map.getZoom()};
      observer.disconnect();
      themeObserver.disconnect();
      window.removeEventListener('scroll',measure);
      window.removeEventListener('resize',measure);
      document.documentElement.classList.remove('geo-modal-open');
      map.destroy();
    }
  };
}
