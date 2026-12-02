import * as THREE from './vendor/three/three.module.min.js';
import {buildFoundryGeometry,foundryTransfers} from './foundry.mjs';
self.onmessage=({data})=>{
 try{
  const geometry=buildFoundryGeometry(THREE,!!data.scanned);
  self.postMessage({geometry},foundryTransfers(geometry));
 }catch(error){self.postMessage({error:String(error)});}
};
