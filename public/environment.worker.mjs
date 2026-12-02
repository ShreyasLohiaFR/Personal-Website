import {studioPixels,atmospherePixels} from './environment-pixels.mjs';
self.addEventListener('message',event=>{
 if(event.data!=='build')return;
 try{
  const studio=studioPixels(),sky=atmospherePixels();
  self.postMessage({studio,sky},[studio.pixels.buffer,sky.pixels.buffer]);
 }catch(error){self.postMessage({error:String(error)});}
});
