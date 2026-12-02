// Reset only an explicit reload. Initial deep links and back/forward
// navigations retain their normal browser semantics.
(() => {
 const navigation=performance.getEntriesByType('navigation')[0];
 const reload=navigation?navigation.type==='reload':performance.navigation?.type===1;
 if(!reload)return;
 const previous=history.scrollRestoration;
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
 let interacted=false;
 const intent=()=>{interacted=true;};
 for(const type of ['wheel','touchstart','pointerdown','keydown'])addEventListener(type,intent,{passive:true,once:true});
 const reset=()=>{if(!interacted)scrollTo({top:0,left:0,behavior:'instant'});};
 reset();
 document.addEventListener('DOMContentLoaded',reset,{once:true});
 addEventListener('pageshow',()=>{
   reset();
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     reset();
     if('scrollRestoration' in history)history.scrollRestoration=previous||'auto';
     for(const type of ['wheel','touchstart','pointerdown','keydown'])removeEventListener(type,intent);
   }));
 },{once:true});
})();
