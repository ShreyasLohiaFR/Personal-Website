// Reset explicit reloads, including fragment URLs. Do not interfere with
// ordinary deep-link entry, native anchors, or browser back/forward.
(() => {
 const navigation=performance.getEntriesByType('navigation')[0];
 const reload=navigation?.type==='reload'||performance.navigation?.type===1;
 if(!reload)return;
 let interacted=false;
 const previous=history.scrollRestoration;
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 const intent=()=>{interacted=true;};
 const events=['wheel','touchstart','pointerdown','keydown'];
 for(const type of events)addEventListener(type,intent,{passive:true,once:true});
 const reset=()=>{
   if(interacted)return;
   // Some engines apply the original fragment after parsing the document.
   // Recheck it at DOM readiness and after the pageshow restoration phase.
   if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
   scrollTo({top:0,left:0,behavior:'instant'});
 };
 reset();
 document.addEventListener('DOMContentLoaded',reset,{once:true});
 addEventListener('load',reset,{once:true});
 addEventListener('pageshow',()=>{
   reset();
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     reset();
     if('scrollRestoration' in history)history.scrollRestoration=previous||'auto';
     for(const type of events)removeEventListener(type,intent);
   }));
 },{once:true});
})();
