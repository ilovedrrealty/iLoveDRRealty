const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const crypto=require('node:crypto')
const ts=require('typescript')
const React=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
const ROOT=path.resolve(__dirname,'../apps/landing/src')
const clone=value=>JSON.parse(JSON.stringify(value))
const compiled=new Map(),pure=new Map()
function source(file,imports={},globals={}){
 const name=path.join(ROOT,file)
 if(!compiled.has(name)){
  const result=ts.transpileModule(fs.readFileSync(name,'utf8'),{fileName:name,reportDiagnostics:true,compilerOptions:{
   target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}})
  assert.deepEqual(result.diagnostics,[]);compiled.set(name,result.outputText)
 }
 const module={exports:{}}
 vm.runInNewContext(compiled.get(name),{module,exports:module.exports,URLSearchParams,
  require:id=>{if(id==='react/jsx-runtime')return require(id);assert.ok(Object.hasOwn(imports,id),'Unexpected application import '+id);return imports[id]},...globals},{filename:name,timeout:3000})
 return module.exports
}
function data(file){
 if(pure.has(file))return pure.get(file)
 const imports={};const text=fs.readFileSync(path.join(ROOT,file),'utf8')
 const syntax=ts.createSourceFile(file,text,ts.ScriptTarget.ES2020,true)
 for(const statement of syntax.statements){
  if(!ts.isImportDeclaration(statement)||statement.importClause?.isTypeOnly)continue
  const bindings=statement.importClause?.namedBindings
  if(bindings&&ts.isNamedImports(bindings)&&bindings.elements.every(element=>element.isTypeOnly)&&!statement.importClause.name)continue
  const id=statement.moduleSpecifier.text;if(!id.startsWith('.'))continue
  const target=path.relative(ROOT,path.resolve(ROOT,path.dirname(file),id)).replaceAll('\\','/')
  assert.ok(target.startsWith('data/')||target==='design')
  imports[id]=id.endsWith('.json')?JSON.parse(fs.readFileSync(path.join(ROOT,target),'utf8')):data(target+'.ts')
 }
 const result=source(file,imports);pure.set(file,result);return result
}
const geometry=data('data/searchAreaOverview.ts'),maps=data('data/searchMap.ts')
const geography=JSON.parse(fs.readFileSync(path.join(ROOT,'data/natural-earth-countries-110m-v5.1.2.json'),'utf8'))
const locales=Object.fromEntries(['en','es'].map(lang=>[lang,JSON.parse(fs.readFileSync(path.join(ROOT,'locales',lang,'search.json'),'utf8'))]))
function tFor(lang){return(key,values={})=>{
 let text=key.split('.').reduce((value,part)=>value?.[part],locales[lang])
 if(typeof text!=='string'&&typeof values.count==='number')text=(key+'_'+(values.count===1?'one':'other')).split('.').reduce((value,part)=>value?.[part],locales[lang])
 assert.equal(typeof text,'string','Missing '+lang+' '+key)
 return text.replace(/{{(\w+)}}/g,(_,name)=>String(values[name]??'{{'+name+'}}'))
}}
function nodes(tree){return Array.isArray(tree)?tree.flatMap(nodes):React.isValidElement(tree)?[tree,...nodes(tree.props.children)]:[]}
const byId=(tree,id)=>nodes(tree).find(node=>node.props['data-testid']===id)
function hooks(){
 const state=[];let index=0,effects=[]
 const api={useId:()=>{const id=index++;return'id-'+id},useState:initial=>{const key=index++;if(!(key in state))state[key]=typeof initial==='function'?initial():initial;return[state[key],value=>{state[key]=typeof value==='function'?value(state[key]):value}]},
  useRef:initial=>{const key=index++;if(!(key in state))state[key]={current:initial};return state[key]},useMemo:callback=>{index++;return callback()},useCallback:(callback,deps)=>{const key=index++,previous=state[key];if(!previous||!deps||!previous.deps||deps.length!==previous.deps.length||deps.some((value,i)=>!Object.is(value,previous.deps[i])))state[key]={callback,deps};return state[key].callback},useEffect:callback=>{index++;effects.push(callback)}}
 return{api,begin(){index=0;effects=[]},reset(){state.length=0;index=0;effects=[]},effects(){for(const effect of effects)effect()}}
}
function overview(lang='en',changes={}){
 const h=hooks(),actions=[],clears=[]
 const Component=source('components/SearchAreaOverviewMap.tsx',{
  react:h.api,'react-i18next':{useTranslation:()=>({t:tFor(lang),i18n:{language:lang}})},
  '../data/natural-earth-countries-110m-v5.1.2.json':geography,'../data/searchMap':maps,'../data/searchAreaOverview':geometry}).default
 const props={areas:[{location:'Cabarete',count:3},{location:'Unknown district',count:2}],available:true,savedCount:7,ungroupedCount:1,selectedLocations:[],spatialActive:false,reason:'missing-key',onAreaSelect:locations=>actions.push(clone(locations)),onClearSpatial:()=>clears.push(null),...changes}
 return{props,actions,clears,render(){h.begin();return Component(props)},effects:()=>h.effects()}
}
function canvasTarget(){const captures=new Set();return{closest:()=>null,setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),getBoundingClientRect:()=>({width:400,height:250}),captures}}
function pointer(target,values={}){return{pointerId:1,pointerType:'touch',isPrimary:true,button:0,clientX:100,clientY:100,target,currentTarget:target,...values}}
function key(target,value){let prevented=false;return{key:value,target,currentTarget:target,preventDefault(){prevented=true},prevented:()=>prevented}}

test('fallback donor geography is the exact approved local asset and has no external geometry source',()=>{
 const asset=fs.readFileSync(path.join(ROOT,'data/natural-earth-countries-110m-v5.1.2.json'))
 assert.equal(geography.features.length,177)
 assert.equal(crypto.createHash('sha256').update(asset.toString('utf8').replaceAll('\r\n','\n')).digest('hex'),'0e63cc1512ccfd5a6b9febe578abff1588e74fdb2cc735c31c2f8fd3ad93bfa5')
 assert.ok(geography.features.some(row=>row.properties.code==='DOM'))
})
test('coverage uses only returned recognized area aggregates, preserves aliases and does not invent unknown areas',()=>{
 const input=[{location:'Santo Domingo',count:4},{location:'Distrito Nacional',count:2},{location:'Unknown district',count:7}]
 const before=JSON.stringify(input),result=geometry.overviewCoverage(input)
 assert.equal(result.shown,6);assert.equal(result.unknown,7);assert.equal(result.points.length,1)
 assert.deepEqual(clone(result.points[0].locations),['Santo Domingo','Distrito Nacional']);assert.equal(JSON.stringify(input),before)
 for(const invalid of [NaN,Infinity,-1,0,1.5,'3'])assert.deepEqual(clone(geometry.overviewAreas([{location:'Cabarete',count:invalid}])),[])
 assert.equal(geometry.overviewAreas(Array.from({length:201},()=>({location:'Cabarete',count:1}))).length,0)
})
test('local view operations remain finite, bounded and recover malformed bounds',()=>{
 for(const bounds of [{west:NaN,east:1,south:1,north:2},{west:2,east:1,south:1,north:2}])assert.deepEqual(clone(geometry.constrainOverview(bounds)),clone(geometry.OVERVIEW_BOUNDS))
 let bounds=geometry.OVERVIEW_BOUNDS
 for(let n=0;n<100;n++)bounds=geometry.zoomOverview(geometry.panOverview(bounds,8,8),0.1)
 assert.ok(bounds.east-bounds.west>=0.5-1e-10&&bounds.north-bounds.south>=0.35-1e-10)
 for(let n=0;n<100;n++)bounds=geometry.zoomOverview(geometry.panOverview(bounds,-8,-8),10)
 assert.ok(bounds.east<=180&&bounds.west>=-180&&bounds.north<=80&&bounds.south>=-80)
 assert.ok(bounds.east-bounds.west<=12&&bounds.north-bounds.south<=8)
 assert.deepEqual(clone(geometry.zoomOverview(bounds,NaN)),clone(bounds))
})
test('actual EN/ES overview renders only area references, truthful counts and local attribution',()=>{
 for(const lang of ['en','es']){
  const h=overview(lang),tree=h.render(),html=renderToStaticMarkup(tree)
  assert.ok(html.includes(locales[lang].map.overview_help.replaceAll('&#x27;',"'")))
  assert.ok(html.includes(tFor(lang)('map.overview_coverage',{count:3})))
  assert.ok(html.includes(tFor(lang)('map.overview_saved',{count:7})))
  assert.equal(nodes(tree).filter(node=>node.props['data-testid']==='area-overview-marker').length,1)
  assert.equal(nodes(tree).filter(node=>node.props['data-testid']==='area-overview-area-choice').length,1)
  assert.ok(html.includes('https://www.naturalearthdata.com/about/terms-of-use/'))
  assert.ok(!html.includes('maps.googleapis.com')&&!html.includes('<script')&&!html.includes('<iframe'))
 }
})
test('all-mapped inventory legitimately has no area markers and never reports no matching properties',()=>{
 const h=overview('en',{areas:[],savedCount:11,ungroupedCount:0}),tree=h.render(),html=renderToStaticMarkup(tree)
 assert.equal(nodes(tree).filter(node=>node.props['data-testid']==='area-overview-marker').length,0)
 assert.ok(html.includes(locales.en.map.overview_empty));assert.ok(html.includes(tFor('en')('map.overview_saved',{count:11})))
 assert.equal(h.actions.length,0)
})
test('loading and API-error handoff hide old groups, choices and coverage instead of displaying stale inventory',()=>{
 for(const available of [false]){
  const h=overview('en',{available}),tree=h.render()
  assert.equal(byId(tree,'area-overview-coverage'),undefined)
  assert.equal(nodes(tree).filter(node=>['area-overview-marker','area-overview-area-choice'].includes(node.props['data-testid'])).length,0)
  assert.equal(h.actions.length,0)
 }
})
test('active spatial filter suppresses even supplied areas and changes only through explicit Clear',()=>{
 const h=overview('es',{spatialActive:true}),tree=h.render(),html=renderToStaticMarkup(tree)
 assert.equal(nodes(tree).filter(node=>node.props['data-testid']==='area-overview-marker').length,0)
 assert.ok(html.includes(locales.es.map.overview_spatial));assert.deepEqual(h.clears,[])
 nodes(tree).find(node=>node.type==='button'&&node.props.children===locales.es.spatial.clear).props.onClick()
 assert.deepEqual(h.clears,[null]);assert.deepEqual(h.actions,[])
})
test('actual zoom, cardinal pan and reset handlers change only the local view',()=>{
 const h=overview(),initial=h.render(),start=clone(byId(initial,'area-overview-canvas').props)
 nodes(initial).find(node=>node.props['aria-label']===locales.en.map.overview_zoom_in).props.onClick()
 let tree=h.render(),current=byId(tree,'area-overview-canvas').props
 assert.ok(current['data-view-east']-current['data-view-west']<start['data-view-east']-start['data-view-west'])
 nodes(tree).find(node=>node.props['aria-label']===locales.en.map.overview_pan_north).props.onClick();tree=h.render()
 assert.ok(byId(tree,'area-overview-canvas').props['data-view-north']>current['data-view-north'])
 nodes(tree).find(node=>node.props['aria-label']===locales.en.map.overview_reset).props.onClick()
 assert.equal(byId(h.render(),'area-overview-canvas').props['data-view-west'],start['data-view-west'])
 assert.deepEqual(h.actions,[]);assert.deepEqual(h.clears,[])
})
test('actual keyboard handler pans and zooms its canvas without intercepting child buttons',()=>{
 const h=overview(),target=canvasTarget();let tree=h.render(),canvas=byId(tree,'area-overview-canvas'),before=canvas.props['data-view-west']
 const arrow=key(target,'ArrowRight');canvas.props.onKeyDown(arrow);assert.equal(arrow.prevented(),true)
 tree=h.render();canvas=byId(tree,'area-overview-canvas');assert.ok(canvas.props['data-view-west']>before)
 const child=key(target,'ArrowLeft');child.target={};canvas.props.onKeyDown(child);assert.equal(child.prevented(),false)
 const home=key(target,'Home');canvas.props.onKeyDown(home);assert.equal(byId(h.render(),'area-overview-canvas').props['data-view-west'],geometry.OVERVIEW_BOUNDS.west)
 assert.deepEqual(h.actions,[]);assert.deepEqual(h.clears,[])
})
test('actual touch drag and pointer release remain local and cannot select an area',()=>{
 const h=overview(),target=canvasTarget();let canvas=byId(h.render(),'area-overview-canvas');const before=canvas.props['data-view-west']
 canvas.props.onPointerDown(pointer(target));assert.equal(target.captures.has(1),true)
 canvas.props.onPointerMove(pointer(target,{clientX:180,clientY:120}));canvas=byId(h.render(),'area-overview-canvas');assert.ok(canvas.props['data-view-west']<before)
 canvas.props.onPointerUp(pointer(target,{clientX:180}));assert.equal(target.captures.size,0)
 assert.deepEqual(h.actions,[]);assert.deepEqual(h.clears,[])
})
test('marker/link targets, secondary pointers and nonprimary mouse buttons do not begin canvas capture',()=>{
 const h=overview(),target=canvasTarget(),canvas=byId(h.render(),'area-overview-canvas')
 for(const change of [{target:{closest:()=>({})}},{isPrimary:false},{pointerType:'mouse',button:2}])canvas.props.onPointerDown(pointer(target,change))
 assert.equal(target.captures.size,0);assert.deepEqual(h.actions,[])
})
test('pointer cancellation or lost capture ends the gesture without a later move or selection',()=>{
 for(const method of ['onPointerCancel','onLostPointerCapture']){
  const h=overview(),target=canvasTarget();let canvas=byId(h.render(),'area-overview-canvas')
  canvas.props.onPointerDown(pointer(target));canvas.props[method](pointer(target));canvas=byId(h.render(),'area-overview-canvas');const west=canvas.props['data-view-west']
  canvas.props.onPointerMove(pointer(target,{clientX:220}));assert.equal(byId(h.render(),'area-overview-canvas').props['data-view-west'],west)
  assert.deepEqual(h.actions,[])
 }
})
test('only explicit marker or named-area choice sends the original stored location strings',()=>{
 const h=overview('en',{areas:[{location:'Distrito Nacional',count:1},{location:'Santo Domingo',count:3}]}),tree=h.render()
 for(const id of ['area-overview-marker','area-overview-area-choice'])byId(tree,id).props.onClick()
 assert.deepEqual(h.actions,[['Distrito Nacional','Santo Domingo'],['Distrito Nacional','Santo Domingo']])
 assert.deepEqual(h.clears,[])
})

function sidebar(keyValue,changes={}){
 const h=hooks(),calls={area:[],view:[],spatial:[]},Fallback=()=>null,Google=()=>null
 const mod=source('components/SearchMapSidebar.tsx',{react:h.api,'react-dom':{createPortal:value=>value},'lucide-react':{ArrowLeft:()=>null,Maximize2:()=>null},
  'react-i18next':{useTranslation:()=>({t:tFor('en')})},'../data/listings':{fmt:String,fmtDOP:String},'../data/searchMap':maps,
  './SearchInventoryMap':{SearchInventoryMap:Google},'./SearchAreaOverviewMap':{__esModule:true,default:Fallback},'../api/imgUrl':{supabaseImgUrl:String}},
  {process:{env:{NEXT_PUBLIC_GOOGLE_MAPS_API_KEY:keyValue}},document:{body:{}}})
 const map={total:10,mapped_total:4,unmapped_total:6,areas:[{location:'Cabarete',count:5}],ungrouped_total:1,limit:1,returned:1,spatial_excluded_unlocated:6,...changes.data}
 Object.defineProperty(map,'items',{get(){throw Error('Exact items must not be read by fallback')}});Object.defineProperty(map,'bounds',{get(){throw Error('Exact bounds must not be read by fallback')}})
 const props={hovered:null,results:[],alsoLike:[],insights:null,currency:'USD',dopRate:60,locations:[],locationLabel:null,spatial:null,onSpatialChange:value=>calls.spatial.push(value),expanded:false,onExpand(){},onClose(){},onCurrencyChange(){},onSelect(){},go(){},
  inventory:{data:map,loading:false,error:false,scope:'owned',retry(){},onAreaSelect:value=>calls.area.push(value),onViewportChange:value=>calls.view.push(value)},...changes}
 function renderMaps(expanded=props.expanded){
  props.expanded=expanded;h.begin();const owner=mod.SearchMapSidebar(props)
  const collapsed=nodes(owner).find(node=>typeof node.type==='function'&&node.type.name==='DRMap');assert.ok(collapsed)
  const modal=nodes(owner).find(node=>typeof node.type==='function'&&node.type.name==='ExpandedSearchMap')
  const expandedMap=modal&&nodes(modal.type(modal.props)).find(node=>typeof node.type==='function'&&node.type.name==='DRMap')
  assert.equal(Boolean(expandedMap),expanded)
  return{collapsed:collapsed.type(collapsed.props),expanded:expandedMap?expandedMap.type(expandedMap.props):null}
 }
 return{calls,Fallback,Google,render(){return renderMaps().collapsed},renderMaps,remount(){h.reset();return renderMaps(false)}}
}
test('actual missing/placeholder-key sidebar passes only aggregate fields and truthful fallback captions',()=>{
 for(const key of ['', 'YOUR_KEY_HERE']){
  const h=sidebar(key),tree=h.render(),fallback=nodes(tree).find(node=>node.type===h.Fallback)
  assert.ok(fallback);assert.equal(fallback.props.reason,'missing-key');assert.equal(fallback.props.savedCount,4)
  assert.ok(!Object.hasOwn(fallback.props,'items')&&!Object.hasOwn(fallback.props,'data')&&!Object.hasOwn(fallback.props,'bounds'))
  const text=nodes(tree).flatMap(node=>typeof node.props.children==='string'?[node.props.children]:[]).join(' ')
  assert.ok(!text.includes(tFor('en')('map.point_limit',{count:1,total:4})))
  assert.ok(nodes(tree).some(node=>typeof node.props.className==='string'&&node.props.className.includes('h-[420px]')&&node.props.className.includes('overflow-hidden')))
 }
})
test('actual Google pending/success branch remains selected until its explicit SDK-error handoff',()=>{
 const h=sidebar('synthetic-no-provider-key'),first=h.render(),google=nodes(first).find(node=>node.type===h.Google)
 assert.ok(google);assert.equal(nodes(first).some(node=>node.type===h.Fallback),false)
 google.props.onUnavailable();const fallback=nodes(h.render()).find(node=>node.type===h.Fallback)
 assert.equal(fallback.props.reason,'provider-error');assert.deepEqual(h.calls.view,[]);assert.deepEqual(h.calls.spatial,[])
})

test('actual Sidebar shares one stable loader-error handoff across collapsed and reopened expanded maps only for its mounted lifetime',()=>{
 for(const sourceMap of ['collapsed','expanded']){
  const h=sidebar('synthetic-no-provider-key'),initial=h.renderMaps(sourceMap==='expanded')
  const google=nodes(initial[sourceMap]).find(node=>node.type===h.Google);assert.ok(google)
  const callback=google.props.onUnavailable
  const opened=h.renderMaps(true)
  for(const tree of Object.values(opened))assert.equal(nodes(tree).find(node=>node.type===h.Google).props.onUnavailable,callback)
  google.props.onUnavailable()
  for(const expanded of [true,false,true,false,true]){
   const maps=h.renderMaps(expanded)
   for(const tree of Object.values(maps).filter(Boolean)){
    assert.equal(nodes(tree).some(node=>node.type===h.Google),false)
    assert.equal(nodes(tree).find(node=>node.type===h.Fallback).props.reason,'provider-error')
   }
  }
  assert.deepEqual(h.calls,{area:[],view:[],spatial:[]})
  const remounted=h.remount()
  assert.ok(nodes(remounted.collapsed).find(node=>node.type===h.Google))
  assert.equal(nodes(remounted.collapsed).some(node=>node.type===h.Fallback),false)
 }
})
test('actual collapsed sidebar keeps spatial query and excluded count, with explicit Clear available in fallback',()=>{
 const spatial={kind:'radius',center:{lat:19.75,lng:-70.4},km:5},h=sidebar('',{spatial}),tree=h.render(),fallback=nodes(tree).find(node=>node.type===h.Fallback)
 assert.equal(fallback.props.spatialActive,true);assert.deepEqual(clone(fallback.props.areas),[]);assert.deepEqual(h.calls.spatial,[])
 fallback.props.onClearSpatial();assert.deepEqual(h.calls.spatial,[null]);assert.deepEqual(h.calls.view,[])
})
test('actual sidebar suppresses stale area interaction for both loading and error inventory states',()=>{
 for(const state of ['loading','error']){
  const h=sidebar('',{inventory:{data:{total:10,mapped_total:4,unmapped_total:6,areas:[{location:'Cabarete',count:5}],ungrouped_total:1,limit:1,returned:1},loading:state==='loading',error:state==='error',scope:'owned',retry(){},onAreaSelect(){},onViewportChange(){}}}),tree=h.render()
  assert.equal(nodes(tree).find(node=>node.type===h.Fallback).props.available,false)
 }
})
test('actual Google loader calls fallback handoff only for a load error, preserving normal idle callback',()=>{
 for(const mode of ['pending','error','loaded']){
  const h=hooks(),unavailable=[],view=[]
  const mod=source('components/SearchInventoryMap.tsx',{react:h.api,'react-i18next':{useTranslation:()=>({t:tFor('en'),i18n:{language:'en'}})},
   '@react-google-maps/api':{GoogleMap:'owned-google-map',MarkerF:'owned-marker',OverlayView:'owned-overlay',useJsApiLoader:()=>({isLoaded:mode==='loaded',loadError:mode==='error'?Error('Synthetic loader failure'):undefined})},
   '../data/searchMap':maps,'../data/searchData':data('data/searchData.ts'),'../data/spatialSearch':data('data/spatialSearch.ts'),'./SearchSpatialControls':{SearchSpatialControls:()=>null,SpatialMapOverlay:()=>null}})
  h.begin();const tree=mod.SearchInventoryMap({apiKey:'synthetic-no-provider-key',data:{items:[],areas:[{location:'Cabarete',count:2}],bounds:null,total:2,mapped_total:0,unmapped_total:2},scope:'owned',locations:[],expanded:false,spatial:null,onSelect(){},onAreaSelect(){},onViewportChange:value=>view.push(value),onUnavailable:()=>unavailable.push(true)})
  h.effects();assert.equal(unavailable.length,mode==='error'?1:0)
  if(mode==='loaded'){
   const map=nodes(tree).find(node=>node.type==='owned-google-map');assert.ok(map)
   map.props.onLoad({panTo(){},setZoom(){},getZoom:()=>9,getBounds:()=>({getNorthEast:()=>({lat:()=>20,lng:()=>-68}),getSouthWest:()=>({lat:()=>18,lng:()=>-72})})})
   map.props.onIdle();assert.deepEqual(clone(view),[{south:18,west:-72,north:20,east:-68}])
  }else assert.equal(nodes(tree).some(node=>node.type==='owned-google-map'),false)
 }
})
