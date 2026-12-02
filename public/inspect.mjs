// Pointer events stay on the document: the background canvas never captures scrolling or links.
export function createInspector(THREE,{parts,scene,camera,backdrop,request}){
 const panel=document.querySelector('#model-inspector'),buttons=document.querySelector('#inspect-parts'),description=document.querySelector('#inspect-description');
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),accent=new THREE.Color(0xb1dce4);
 // A small, non-intercepting hover caption makes the physical parts discoverable.
 // Keyboard and touch continue to use the native accessible inspector.
 const hint=document.createElement('div');hint.className='model-hint';hint.hidden=true;
 hint.setAttribute('aria-hidden','true');
 const hintName=document.createElement('strong'),hintAction=document.createElement('span');
 hint.append(hintName,hintAction);document.body.append(hint);
 let hinted=null;
 function showHint(part){
   if(!part||!pointer||!enabled){hint.hidden=true;hinted=null;return;}
   if(hinted!==part.id){
     hintName.textContent=part.label;
     hintAction.textContent=part.activate?'Click to change view':'Click to inspect';
     hinted=part.id;
   }
   hint.hidden=false;
   const w=hint.offsetWidth,h=hint.offsetHeight;
   const x=Math.min(Math.max(12,pointer[0]+20),innerWidth-w-12);
   const y=pointer[1]+22+h<innerHeight-12?pointer[1]+22:Math.max(12,pointer[1]-h-18);
   hint.style.transform='translate3d('+x+'px,'+y+'px,0)';
 }
 let enabled=false,chapter=null,available=[],pickMeshes=[],hover=null,pinned=null,pointer=null,down=null,dirtyPick=true,active=null,changed=false;
 const meshOwners=new Map(),projected=new THREE.Vector3();
 let pointsReport='',strengthReport='',activeReport='',hoverReport='';
 // Publish the initial empty selection even when no selection has ever changed.
 backdrop.dataset.activePart='';
 for(const part of parts){
   const meshes=[],materials=new Map();
   part.root.traverse(node=>{
     if(!node.isMesh)return;
     // Exclusions apply to entire independently registered subassemblies.
     for(let parent=node;parent;parent=parent.parent){if(part.exclude?.includes(parent))return;if(parent===part.root)break;}
     meshes.push(node);
     if(part.preserveColor)return;
     const original=node.material;
     if(!original?.color)return;
     if(!materials.has(original)){
       const clone=original.clone();materials.set(original,{clone,color:clone.color.clone(),emissive:clone.emissive?.clone(),intensity:clone.emissiveIntensity});
     }
     node.material=materials.get(original).clone;
   });
   part.meshes=meshes;part.materials=[...materials.values()];part.amount=0;
 }
 const blocked=target=>target?.closest?.('.copy,.topbar,.view-tools,.site-footer,a,button,input,summary');
 function select(part){
   if(!part||!available.includes(part))return;
   pinned=pinned===part.id&&!part.activate?null:part.id;
   part.activate?.();
   description.textContent=pinned?part.description:'Choose a component to inspect.';
   updateButtons();request();
 }
 function updateButtons(){
   for(const b of buttons.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.part===pinned));
 }
 function setChapter(next){
   if(next===chapter)return;
   chapter=next;pinned=hover=null;dirtyPick=true;
   available=parts.filter(p=>p.chapter===chapter);
   pickMeshes=available.flatMap(p=>p.meshes);meshOwners.clear();for(const part of available)for(const mesh of part.meshes)meshOwners.set(mesh,part);
   buttons.replaceChildren(...available.map(p=>{
     const b=document.createElement('button');b.type='button';b.textContent=p.label;b.dataset.part=p.id;b.setAttribute('aria-pressed','false');
     b.addEventListener('click',()=>select(p));return b;
   }));
   description.textContent='Choose a component to inspect.';
   panel.hidden=!enabled||!available.length;
   if(panel.hidden)panel.open=false;
 }
 function hit(x,y){
   const rect=backdrop.getBoundingClientRect();
   if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom||!available.length)return null;
   ndc.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
   ray.setFromCamera(ndc,camera);
   const result=ray.intersectObjects(pickMeshes,false)[0];
   return result?meshOwners.get(result.object)||null:null;
 }
 function clear(){hover=null;pinned=null;pointer=null;down=null;dirtyPick=true;showHint(null);delete document.body.dataset.modelHot;updateButtons();request();}
 addEventListener('pointermove',event=>{
   if(!enabled||event.pointerType==='touch')return;
   pointer=blocked(event.target)?null:[event.clientX,event.clientY];dirtyPick=true;request();
 },{passive:true});
 addEventListener('pointerdown',event=>{
   down=null;
   if(!enabled||event.button!==0||blocked(event.target))return;
   down=[event.clientX,event.clientY,scrollY];
 },{passive:true});
 addEventListener('pointerup',event=>{
   const start=down;down=null;
   if(!enabled||!start||blocked(event.target)||(Math.hypot(event.clientX-start[0],event.clientY-start[1])>9||Math.abs(scrollY-start[2])>9))return;
   select(hit(event.clientX,event.clientY));
 },{passive:true});
 addEventListener('pointercancel',()=>{down=null;});
 document.addEventListener('pointerleave',()=>{pointer=null;dirtyPick=true;request();});
 addEventListener('keydown',event=>{if(event.key==='Escape'){panel.open=false;clear();}});
 return {
   enable(value){enabled=value;if(!enabled){clear();panel.hidden=true;panel.open=false;}else{panel.hidden=!available.length;dirtyPick=true;}},
   get active(){return active;},
   get changed(){return changed;},
   get animating(){return enabled&&parts.some(p=>Math.abs(p.amount-(p.id===active?1:0))>.008);},
   strength(id){return parts.find(p=>p.id===id)?.amount||0;},
   update(progress,desired,form,wallTime=0,closing=false,scrolling=false){
     changed=false;
     const stable=Math.abs(progress-desired)<.08;
     const next=!enabled||!stable||closing?null:form.board>.97?2:form.screen>.97?3:form.board<.02&&form.screen<.02?'core':null;
     setChapter(next);
     // No inspection target during the contact finale: leave world updates to the renderer.
     // Update just the inspectable branches, not the entire static terrain.
     // The actual renderer updates the remaining scene once per draw.
     if(available.length){camera.updateMatrixWorld();for(const part of available)part.root.updateWorldMatrix(true,dirtyPick&&!scrolling);}
     if(dirtyPick&&!scrolling){hover=pointer&&enabled?hit(...pointer)?.id||null:null;dirtyPick=false;}
     active=enabled?(hover||pinned):null;
     if((hover||'')!==hoverReport){hoverReport=hover||'';if(hover)document.body.dataset.modelHot=hover;else delete document.body.dataset.modelHot;}
     if(!scrolling)showHint(available.find(p=>p.id===hover));
     else if(!hint.hidden)showHint(null);
     if((active||'')!==activeReport){activeReport=active||'';backdrop.dataset.activePart=activeReport;}
     const rect=available.length?backdrop.getBoundingClientRect():null,points={};
     for(const part of available){
       const point=projected.fromArray(part.anchor).applyMatrix4(part.root.matrixWorld).project(camera);
       points[part.id]=[Math.round(rect.left+(point.x+1)*rect.width/2),Math.round(rect.top+(1-point.y)*rect.height/2)];
     }
     const nextPoints=JSON.stringify(points);if(nextPoints!==pointsReport){pointsReport=nextPoints;backdrop.dataset.partPoints=nextPoints;}
     const strengths={};
     for(const part of parts){
       const target=part.id===active?1:0;
       const before=part.amount;
       part.amount+=(target-part.amount)*(1-Math.exp(-Math.max(wallTime,.016)*12));
       if(Math.abs(target-part.amount)<.008)part.amount=target;
       changed ||= before!==part.amount;
       part.motion?.(part.amount);
       strengths[part.id]=part.amount;
       if(before!==part.amount)for(const m of part.materials){
         m.clone.color.copy(m.color).lerp(accent,part.amount*.16);
         if(m.emissive){m.clone.emissive.copy(m.emissive).lerp(accent,part.amount*.24);m.clone.emissiveIntensity=(m.intensity||1)+part.amount*.22;}
       }
     }
     const nextStrengths=JSON.stringify(strengths);if(nextStrengths!==strengthReport){strengthReport=nextStrengths;backdrop.dataset.partStrengths=nextStrengths;}
   }
 };
}
