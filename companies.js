'use strict';
const companyCols=[
  ['total','Агрегаты','','equipment'],['points','Точки','','point'],
  ['ok','Норма','ok','ok'],['warn','Предупреждения','warn','warn'],
  ['alarm','Аварии','danger','alarm'],['unread','Новые события','accent','events']
];
const companyConditions={
  all:'Все предприятия',
  attention:'С предупреждениями или авариями',
  alarm:'Только с авариями',
  unread:'С непросмотренными событиями'
};
let companySearch='',companyFilter='all',companyMapOpen=false;
let selectedCompanyId='',companyMapController;
let companySort={column:'name',direction:'ascending'};
function entryRoute() {
  const firms=accessibleFirms();
  return firms.length===1?routeFor(firms[0]):'enterprises';
}
function companyColumns() {
  const keys=data.preferences.companyColumns?.[currentAccountId];
  return Array.isArray(keys)?companyCols.filter(([key])=>keys.includes(key)):companyCols;
}
function companyFilterControl(group='company-filter') {
  const items=Object.entries(companyConditions).map(([value,label])=>'<label class="company-menu-choice"><input type="radio" data-company-filter name="'+group+'" value="'+value+'" '+(value===companyFilter?'checked':'')+'><span>'+label+'</span></label>');
  return context(items,'Фильтр предприятий','filter','company-tool company-filter-toggle');
}
function companyList() {
  const top='<header class="top"><div class="brand">WEB Monitor</div>'+account()+'</header>';
  if(!accessibleFirms().length)return '<div class="shell stack">'+top+'<h1>Предприятия</h1>'+empty('У аккаунта нет доступных предприятий.')+'</div>';
  const selected=new Set(companyColumns().map(([key])=>key));
  if(companySort.column!=='name'&&!selected.has(companySort.column))companySort={column:'name',direction:'ascending'};
  const columnItems=companyCols.map(([key,label])=>'<label class="company-menu-choice"><input type="checkbox" name="company-column" value="'+key+'" '+(selected.has(key)?'checked':'')+'><span>'+label+'</span></label>');
  const columns=context([...columnItems,'<button type="button" id="company-columns-reset">Стандартные колонки</button>'],'Настройка колонок','sliders','company-tool');
  const map='<button type="button" class="company-tool '+(companyMapOpen?'active':'')+'" id="company-map-toggle" title="Карта предприятий" aria-label="Карта предприятий" aria-controls="company-map" aria-expanded="'+companyMapOpen+'">'+uiIcon('globe')+'</button>';
  const register=currentAccountId===ownerAccountId?run('Зарегистрировать предприятие',registerFirm,'company-tool primary','firm-add'):'';
  return '<main class="shell company-page">'+companyMapMarkup()+'<div class="company-content">'+top+'<h1 class="visually-hidden">Предприятия</h1><div class="company-toolbar">'+searchBox('company-search','Поиск предприятия','Название или адрес',companySearch)+companyFilterControl()+columns+map+register+'</div><div id="company-filter-condition"></div><div id="company-map-slot" aria-hidden="true"></div><div id="company-list"></div></div><div id="company-row-menu" class="menu" popover="auto" role="menu" aria-label="Действия с предприятием"></div><p id="company-selection-status" class="visually-hidden" aria-live="polite"></p></main>';
}
function registerFirm() {
  if(currentAccountId!==ownerAccountId)return;
  dialog('Регистрация предприятия',field('Сокращённое название','name','','required maxlength="80"')+'<p class="notice">Укажите вымышленное название. Остальные сведения можно заполнить в настройках.</p>',v=>{
    if(!v.name.trim()) throw new Error('Укажите сокращённое название.');
    const id=uid();
    save(()=>commit(next=>next.firms.push({id,name:v.name.trim(),fullName:'',city:'',logo:'',code:'',activity:'',email:'',address:'',lat:null,lon:null,folders:[],assets:[],devices:[],assignments:[],events:[],memberships:[{accountId:'demo-account',position:'',role:3,scope:'',pending:false}],channels:'Журнал',role:3,scope:''})));
    companySearch='';render();
  });
}


function filteredCompanies(firms) {
  const query=companySearch.trim().toLocaleLowerCase();
  return firms.map(f=>({...f,...counts(f)})).filter(f=>{
    if(!(f.name+' '+f.address).toLocaleLowerCase().includes(query))return false;
    if(companyFilter==='attention')return f.warn+f.alarm>0;
    if(companyFilter==='alarm')return f.alarm>0;
    if(companyFilter==='unread')return f.unread>0;
    return true;
  }).sort((a,b)=>{
    const key=companySort.column;
    const difference=key==='name'?a.name.localeCompare(b.name):a[key]-b[key];
    return (companySort.direction==='ascending'?difference:-difference)||a.name.localeCompare(b.name);
  });
}
function companyTableHeader(key,label,icon='',tone='',summary='') {
  const sort=companySort.column===key?companySort.direction:'none';
  const arrow=sort==='none'?'':uiIcon(sort==='ascending'?'arrow-up':'arrow-down','company-sort-arrow');
  const title=icon?'<span class="company-column-icon '+tone+'">'+uiIcon(icon)+'</span>':'';
  return '<th scope="col" aria-sort="'+sort+'"><button type="button" data-company-sort="'+key+'" aria-label="'+esc(label+(summary?' · '+summary:''))+'" title="'+esc(label)+'">'+title+'<span class="company-column-label">'+esc(label)+'</span>'+arrow+(summary?'<small>'+summary+'</small>':'')+'</button></th>';
}
function updateCompanySelection(rows) {
  const selected=rows.find(f=>f.id===selectedCompanyId);
  selectedCompanyId=selected?.id||'';
  document.querySelectorAll('[data-company-id]').forEach(row=>row.classList.toggle('company-selected',row.dataset.companyId===selectedCompanyId));
  document.querySelector('#company-selection-status').textContent=selected?'Выбрано предприятие: '+selected.name:'';
  companyMapController?.update(rows,selected,companyMapOpen);
}
function drawCompanies() {
  const firms=accessibleFirms(),cols=companyColumns(),rows=filteredCompanies(firms);
  const numbers=f=>cols.map(([k,,tone])=>'<span class="'+(f[k]?tone:'dim')+'">'+(f[k]||'—')+'</span>');
  const total=Object.fromEntries(cols.map(([k])=>[k,rows.reduce((n,f)=>n+f[k],0)]));
  const companyRows=rows.map(f=>{
    const identity='<a class="company-identity" href="#'+routeFor(f)+'" title="'+esc(f.name+(f.address?' · '+f.address:''))+'">'+firmLogo(f)+'<span class="company-identity-text"><strong>'+esc(f.name)+'</strong>'+(f.address?'<small>'+esc(f.address)+'</small>':'')+'</span></a>';
    return '<tr data-company-id="'+esc(f.id)+'">'+cells(identity,...numbers(f)).slice(4);
  }).join('');
  const list=document.querySelector('#company-list');
  const scrollLeft=list.querySelector('.tablewrap')?.scrollLeft||0;
  const first=companyTableHeader('name','Предприятие','','',rows.length+' из '+firms.length);
  const headers=cols.map(([key,label,tone,icon])=>companyTableHeader(key,label,icon,tone)).join('');
  list.innerHTML='<div class="tablewrap company-table" style="--company-column-count:'+cols.length+'"><table><colgroup><col class="company-name-column">'+cols.map(()=>'<col>').join('')+'</colgroup><thead><tr>'+first+headers+'</tr></thead><tbody><tr class="total">'+cells('Всего',...numbers(total)).slice(4)+companyRows+(!rows.length?'<tr><td colspan="'+(cols.length+1)+'">Нет предприятий по выбранным условиям</td></tr>':'')+'</tbody></table></div>';
  updateCompanyTableLayout(list);
  list.querySelector('.tablewrap').scrollLeft=scrollLeft;
  document.querySelectorAll('.company-filter-toggle').forEach(el=>el.classList.toggle('active',companyFilter!=='all'));
  document.querySelectorAll('[data-company-filter]').forEach(el=>{el.checked=el.value===companyFilter});
  document.querySelectorAll('#company-search,#map-company-search').forEach(input=>{if(input.value!==companySearch)input.value=companySearch});
  const resetLabel=[companySearch.trim()&&'Поиск',companyFilter!=='all'&&companyConditions[companyFilter]].filter(Boolean).join(' · ');
  document.querySelector('#company-filter-condition').innerHTML=!companyMapOpen&&resetLabel?'<button type="button" data-company-clear title="Сбросить поиск и фильтр" aria-label="Сбросить поиск и фильтр">'+esc(resetLabel)+uiIcon('close')+'</button>':'';
  const mapReset=document.querySelector('#company-map-reset');
  mapReset.hidden=!resetLabel;
  mapReset.title=resetLabel?'Сбросить: '+resetLabel:'Сбросить поиск и фильтр';
  updateCompanySelection(rows);
}
function updateCompanyTableLayout(list) {
  const table = list.querySelector('.company-table');
  if(!table)return;
  const nameColumn = table.querySelector('.company-name-column');
  const columns = nameColumn.parentElement.children.length - 1;
  const available = table.clientWidth;
  // Explicit pixel widths keep the name allocation in Chromium's fixed table layout.
  const textWidth = Math.max(215 + columns * 120, columns * 120 / .70);
  const compact = columns > 0 && available < textWidth;
  table.classList.toggle('compact-headings',compact);
  const nameWidth = compact
    ? Math.min(420, Math.max(104, Math.floor(available * .48)), Math.max(104,available - columns * 28))
    : Math.min(available,Math.max(215,Math.floor(available * .30)));
  nameColumn.style.width = columns ? nameWidth + 'px' : '100%';

  const labels = [...table.querySelectorAll('.company-identity-text')];
  for(const label of labels)label.classList.remove('company-name-wrap');
  const wrapped = labels.filter(label=>{
    const name = label.querySelector('strong');
    return name.scrollWidth > name.clientWidth;
  });
  for(const label of wrapped)label.classList.add('company-name-wrap');
}

let companyTableObserver;
function bindCompanies() {
  const list=document.querySelector('#company-list');
  if(!list)return;
  companyTableObserver = new ResizeObserver(()=>updateCompanyTableLayout(list));
  companyTableObserver.observe(list);
  const mapToggle=document.querySelector('#company-map-toggle');
  const menu=document.querySelector('#company-row-menu');
  const toggleMap=open=>{
    companyMapOpen=open;
    mapToggle.setAttribute('aria-expanded',String(open));
    mapToggle.classList.toggle('active',open);
    drawCompanies();
  };
  companyMapController=bindCompanyMap(selectRow);
  document.querySelectorAll('#company-search,#map-company-search').forEach(input=>input.oninput=()=>{
    companySearch=input.value;
    drawCompanies();
  });
  document.querySelector('.company-page').addEventListener('click',event=>{
    if(!event.target.closest('[data-company-clear]'))return;
    companySearch='';companyFilter='all';
    drawCompanies();
    const focus=document.querySelector('#company-map[data-mode="full"] #map-company-search')??document.querySelector('#company-search');
    focus.focus({preventScroll:true});
  });
  mapToggle.onclick=()=>toggleMap(!companyMapOpen);
  document.querySelectorAll('[data-company-filter]').forEach(input=>input.onchange=()=>{
    companyFilter=input.value;
    const details=input.closest('details');
    details.open=false;
    drawCompanies();
    details.querySelector('summary').focus();
  });
  const choices=[...document.querySelectorAll('[name=company-column]')];
  function saveColumns() {
    const keys=choices.filter(box=>box.checked).map(box=>box.value);
    try {
      commit(next=>{(next.preferences.companyColumns??={})[currentAccountId]=keys},true);
    } catch(err) {
      const saved=companyColumns().map(([key])=>key);
      choices.forEach(box=>{box.checked=saved.includes(box.value)});
      report(err.message);
      return;
    }
    if(companySort.column!=='name'&&!keys.includes(companySort.column))companySort={column:'name',direction:'ascending'};
    drawCompanies();
  }
  choices.forEach(box=>box.onchange=saveColumns);
  document.querySelector('#company-columns-reset').onclick=()=>{
    choices.forEach(box=>{box.checked=true});
    saveColumns();
  };
  function selectRow(id) {
    if(selectedCompanyId===id)return;
    selectedCompanyId=id;
    updateCompanySelection(filteredCompanies(accessibleFirms()));
  }
  let touchStart,draggedTable=false;
  list.addEventListener('pointerdown',e=>{
    draggedTable=false;
    touchStart=e.pointerType==='touch'?e.clientX:undefined;
  },{passive:true});
  list.addEventListener('pointermove',e=>{
    if(touchStart!==undefined&&Math.abs(e.clientX-touchStart)>9)draggedTable=true;
  },{passive:true});
  list.addEventListener('pointercancel',()=>{if(touchStart!==undefined)draggedTable=true});
  list.onclick=event=>{
    if(draggedTable&&event.detail){
      event.preventDefault();
      return;
    }
    const sort=event.target.closest('[data-company-sort]');
    if(sort) {
      const column=sort.dataset.companySort;
      const direction=column===companySort.column?(companySort.direction==='ascending'?'descending':'ascending'):(column==='name'?'ascending':'descending');
      companySort={column,direction};
      drawCompanies();
      list.querySelector('[data-company-sort="'+column+'"]').focus();
      return;
    }
    const row=event.target.closest('[data-company-id]');
    if(row&&!event.target.closest('a,button,input,select'))selectRow(row.dataset.companyId);
  };
  function openRowMenu(row,x,y) {
    const firm=accessibleFirms().find(f=>f.id===row.dataset.companyId);
    if(!firm)return;
    selectRow(firm.id);
    document.querySelectorAll('.company-page details[open]').forEach(d=>d.open=false);
    menu.innerHTML='<a role="menuitem" href="#'+routeFor(firm)+'">'+uiIcon('enterprises')+'Перейти на предприятие</a>'+(hasCoordinates(firm)?'<button type="button" role="menuitem" data-show-on-map>'+uiIcon('globe')+'Показать на карте</button>':'');
    menu.querySelector('[data-show-on-map]')?.addEventListener('click',()=>{
      menu.hidePopover();
      if(!companyMapOpen)toggleMap(true);
      companyMapController.focusFirm(firm.id);
      document.querySelector('#company-map-slot').scrollIntoView({block:'nearest'});
    });
    if(!menu.matches(':popover-open'))menu.showPopover();
    menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px';
    menu.querySelector('[role=menuitem]').focus({preventScroll:true});
    menu.onkeydown=event=>{
      const items=[...menu.querySelectorAll('[role=menuitem]')];
      if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();
        menu.hidePopover();row.querySelector('a').focus({preventScroll:true});
      }else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
        event.preventDefault();
        const i=items.indexOf(document.activeElement);
        const index=event.key==='Home'?0:event.key==='End'?items.length-1:(i+items.length+(event.key==='ArrowDown'?1:-1))%items.length;
        items[index].focus({preventScroll:true});
      }
    };
  }
  list.oncontextmenu=event=>{
    const row=event.target.closest('[data-company-id]');
    if(!row)return;
    event.preventDefault();
    openRowMenu(row,event.clientX,event.clientY);
  };
  list.onkeydown=event=>{
    const row=event.target.closest('[data-company-id]');
    if(!row)return;
    if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){
      event.preventDefault();
      const rect=event.target.getBoundingClientRect();
      openRowMenu(row,rect.left,rect.bottom);
    }else if(event.key===' '){
      event.preventDefault();
      selectRow(row.dataset.companyId);
    }
  };
  drawCompanies();
}
function releaseCompanyMap() {
  companyTableObserver?.disconnect();
  companyTableObserver = undefined;
  companyMapController?.disconnect();
  companyMapController=undefined;
}
