'use strict';

const mapLibreCDN = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/';
const mapStyles = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  detail: 'https://tiles.openfreemap.org/styles/liberty'
};
const ukraineCamera = {center:[31.1,49.05],zoom:5.25};
let mapLibrary;

function mapLibre() {
  if(mapLibrary)return mapLibrary;
  mapLibrary=new Promise((resolve,reject)=>{
    const stylesheet=document.createElement('link');
    stylesheet.rel='stylesheet';
    stylesheet.href=mapLibreCDN+'maplibre-gl.css';
    stylesheet.media='print';
    stylesheet.onload=()=>{stylesheet.media='all'};
    document.head.append(stylesheet);
    const script=document.createElement('script');
    script.src=mapLibreCDN+'maplibre-gl.js';
    script.async=true;
    const timer=setTimeout(()=>fail(),15000);
    function fail(){
      clearTimeout(timer);
      stylesheet.remove();
      script.remove();
      reject(new Error('MapLibre недоступна.'));
    }
    script.onload=()=>{clearTimeout(timer);resolve(window.maplibregl)};
    script.onerror=fail;
    document.head.append(script);
  }).catch(error=>{mapLibrary=null;throw error});
  return mapLibrary;
}

class GeoMap {
  constructor(container,status,options={}) {
    this.container=container;
    this.status=status;
    this.destroyed=false;
    this.markers=new Map();
    this.pendingStyle=options.style;
    this.message('Загрузка карты…');
    this.ready=mapLibre().then(lib=>{
      if(this.destroyed)return false;
      this.library=lib;
      this.map=new lib.Map({
        container,
        style:{version:8,sources:{},layers:[]},
        center:options.center??ukraineCamera.center,
        zoom:options.zoom??ukraineCamera.zoom,
        dragRotate:false,pitchWithRotate:false,touchPitch:false,
        maxPitch:0,renderWorldCopies:false,attributionControl:false,
        scrollZoom:false,keyboard:options.keyboard!==false
      });
      this.map.touchZoomRotate.disableRotation();
      this.map.keyboard.disableRotation();
      if(options.padding)this.map.setPadding(options.padding);
      this.map.on('error',()=>{
        if(!this.destroyed&&!this.loadingStyle)this.message('Не удалось загрузить часть карты.');
      });
      this.map.on('webglcontextlost',()=>this.message('Карта временно недоступна.'));
      this.setStyle(this.pendingStyle);
      return true;
    }).catch(()=>{
      if(!this.destroyed)this.message('Карта недоступна. Проверьте соединение и поддержку WebGL.');
      return false;
    });
  }

  message(message) {
    this.status.textContent=message;
    this.status.hidden=!message;
  }

  async setStyle(name) {
    this.pendingStyle=name;
    if(!this.map||name===this.requestedStyle)return;
    this.requestedStyle=name;
    this.loadingStyle=true;
    this.styleRequest?.abort();
    const request=new AbortController();
    this.styleRequest=request;
    const timeout=setTimeout(()=>request.abort(),12000);
    this.message('Загрузка карты…');
    try {
      const response=await fetch(mapStyles[name],{signal:request.signal});
      if(!response.ok)throw new Error('Стиль недоступен.');
      const style=await response.json();
      if(this.destroyed||request!==this.styleRequest)return;
      delete style.center;
      delete style.zoom;
      delete style.bearing;
      delete style.pitch;
      this.map.setStyle(style,{diff:false});
      this.map.once('style.load',()=>{
        if(!this.destroyed&&request===this.styleRequest){
          this.loadingStyle=false;
          this.message('');
        }
      });
    } catch {
      if(!this.destroyed&&request===this.styleRequest){
        this.loadingStyle=false;
        this.requestedStyle=null;
        this.message('Подложка недоступна. Проверьте соединение.');
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  marker(key,coords,element,options={}) {
    if(!this.map)return null;
    const old=this.markers.get(key);
    if(old){
      old.setLngLat(coords);
      return old;
    }
    const marker=new this.library.Marker({element,...options}).setLngLat(coords).addTo(this.map);
    this.markers.set(key,marker);
    return marker;
  }

  trimMarkers(keys) {
    for(const [key,marker] of this.markers)if(!keys.has(key)){
      marker.remove();
      this.markers.delete(key);
    }
  }

  move(center,zoom,point) {
    if(!this.map)return;
    const anchor=this.map.project(this.map.getCenter());
    this.map.easeTo({center,zoom,offset:point?[point.x-anchor.x,point.y-anchor.y]:[0,0]});
  }

  destroy() {
    this.destroyed=true;
    this.styleRequest?.abort();
    this.trimMarkers(new Set());
    this.map?.remove();
    this.map=null;
  }
}

function geoAttribution() {
  return '<small class="geo-attribution"><a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></small>';
}
