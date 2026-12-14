'use strict';
// Local, shared SVG icon set. No external images or dependencies.
const iconPaths={
  home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
  equipment:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  events:'<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20h4"/>',
  devices:'<path d="M12 5v15M8 20h8M8 9a5 5 0 0 0 0 7M16 9a5 5 0 0 1 0 7M5 6a9 9 0 0 0 0 13M19 6a9 9 0 0 1 0 13"/><circle cx="12" cy="10" r="1.5"/>',
  settings:'<path d="M9 2h6l1 4 3-1 3 5-3 2 3 2-3 5-3-1-1 4H9l-1-4-3 1-3-5 3-2-3-2 3-5 3 1z"/><circle cx="12" cy="12" r="3.2"/>',
  firm:'<path d="M3 21V8l6 4V8l6 4V4h5l1 17zM7 17h2m3 0h2m3 0h1"/>',
  enterprises:'<rect x="3" y="5" width="8" height="15" rx="1"/><path d="M11 9h8a2 2 0 0 1 2 2v9H3M7 9h.01M7 13h.01M7 17h.01M16 13h.01M16 17h.01"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  minimize:'<path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6"/>',
  minus:'<path d="M5 12h14"/>',
  maximize:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  folder:'<path d="M3 7V5h7l2 2h9v13H3z"/><path d="M3 10h18"/>',
  point:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
  fan:'<circle cx="12" cy="11" r="8"/><circle cx="12" cy="11" r="2"/><path d="M12 9c-5-6-8 1-2 2m4 0c6-5-1-8-2-2m0 4c5 6 8-1 2-2m-4 0c-6 5 1 8 2 2M7 19v2h10v-2"/>',
  pump:'<path d="M4 8h6V3h6v5h4v4h-4a6 6 0 1 1-12 0zM7 19v2h11v-2"/><circle cx="10" cy="13" r="3"/>',
  motor:'<rect x="4" y="6" width="15" height="12" rx="4"/><path d="M19 10h4v4h-4M2 10h2M2 14h2M8 7v10M12 7v10M16 7v10M6 18v3h11v-3"/>',
  gear:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="10" cy="12" r="4"/><circle cx="17" cy="12" r="2"/><path d="M10 8v8M6 12h8"/>',
  compressor:'<rect x="3" y="11" width="18" height="8" rx="4"/><path d="M7 19v2h10v-2M7 11V7h4v4M14 11V4h4v7M11 7h3"/>',
  rpm:'<path d="M5 18a9 9 0 1 1 14 0M12 12l4-4"/><circle cx="12" cy="12" r="1"/>',
  temp:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 10v7"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  more:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  sliders:'<path d="M4 7h4m4 0h8M4 12h9m4 0h3M4 17h2m4 0h10"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="17" r="2"/>',
  locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  'firm-add':'<path d="M3 21V5h10v16M13 12h5v9M2 21h19M6 9h4m-4 4h4m-4 4h4M19 2v7m-3.5-3.5h7"/>',
  'arrow-up':'<path d="M12 19V5m-6 6 6-6 6 6"/>',
  'arrow-down':'<path d="M12 5v14m-6-6 6 6 6-6"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  ok:'<circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/>',
  warn:'<path d="m12 3 10 18H2zM12 9v5M12 17h.01"/>',
  alarm:'<path d="m12 2 10 10-10 10L2 12zM12 7v6M12 16h.01"/>',
  missing:'<circle cx="12" cy="12" r="9"/><path d="m6 18 12-12"/>',
  error:'<circle cx="12" cy="12" r="9"/><path d="m8 8 8 8m0-8-8 8"/>'
};
function uiIcon(name,cls=''){
  return '<svg class="ui-icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[name]||iconPaths.equipment)+'</svg>';
}
function machineIconName(type=''){
  const text=type.toLocaleLowerCase();
  return text.includes('вентил')||text.includes('дымос')?'fan':text.includes('насос')?'pump':text.includes('двигател')?'motor':text.includes('редуктор')?'gear':text.includes('компрессор')?'compressor':'equipment';
}
