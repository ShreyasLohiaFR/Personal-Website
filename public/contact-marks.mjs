// Exact 64x64 silhouette masks, baked from vector artwork.
// GitHub: Primer Octicons mark-github-24 (MIT). LinkedIn: Simple Icons
// LinkedIn mark (CC0 icon data); third-party marks identify their destinations.
// Resume: original folded document pictogram. No external runtime requests.
// Rasterized at 256px, downsampled to 64px, thresholded at alpha 150.
export const contactMarkSize=64;
export const contactMasks=Object.freeze({
  "github": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/4AAAAAAAP//8AAAAAAH///+AAAAAB////+AAAAAP////8AAAAD/////8AAAAf/////4AAAD//////wAAAf//////gAAD///////AAAf//////+AAD///////8AAf///////4AD/4f//+H/gAP/AfgPgP/AB/8AAAAA/+AH/wAAAAD/4A//AAAAAP/wD/8AAAAA//Af/wAAAAD/+B//AAAAAf/4H/8AAAAA//g//gAAAAB//D/+AAAAAH/8P/wAAAAAP/w//AAAAAA//D/8AAAAAD/8P/wAAAAAP/x//AAAAAA//n/8AAAAAD/+f/wAAAAAP/5//AAAAAA//n/8AAAAAD/8P/wAAAAAP/w//gAAAAB//D/+AAAAAH/8P/8AAAAA//w//4AAAAH//D//gAAAA//8H//gAAAH//gf//AAAA//+B///AAAP//4D8H/AAD///APwP/gB///8Afwf8AD///gB/h/gAH//+AD+D8AAf//wAH8AAAA//+AAfwAAAD//4AA/gAAAP//AAB/AAAA//4AAD+AAAD//AAAH/EAAP/4AAAP/wAA//AAAAf/AAD/4AAAAf8AAP+AAAAA/wAA/wAAAAA/AAD8AAAAAA4AAHAAAAAAAAAAAAAAAAAAAAAAAAA=",
  "linkedin": "H/////////h//////////n/////////+/////////////////////////////////////////////////////////////////+B/////////wD////////+AH////////4AP////////gA////////+AD////////4AP////////gB/////////AH////////+A/////////8P//////////////////////////////////////////////Af///4AfgDwAf///gB+AMAAf//+AH4AgAA///4AfgAAAB///gB+AAAAH//+AH4AAAAP//4AfgAAAA///gB+AAAAD//+AH4AH4AP//4AfgA/wA///gB+AH/AD//+AH4Af+AH//4AfgB/4Af//gB+AH/gB//+AH4Af+AH//4AfgB/4Af//gB+AH/gB//+AH4Af+AH//4AfgB/4Af//gB+AH/gB//+AH4Af+AH//4AfgB/4Af//gB+AH/gB//+AH4Af+AH//4AfgB/4Af//gB+AH/gB//+AH4Af+AH//4AfgB/4Af//gB+AP/gB//+AH4Af+AH//8AfgD/4A/////////////////////////////////////////////////////////////////9//////////n/////////+H/////////g=",
  "resume": "AAAAAAAAAAAAAAAAAAAAAAB/////AAAAAH////+AAAAAf////8AAAAB/////4AAAAHgAAA/wAAAAeAAAD/gAAAB4AAAP/AAAAHgAAA9+AAAAeAAADz8AAAB4AAAPH4AAAHgAAA8PwAAAeAAADwfgAAB4AAAPA/AAAHgAAA8B+AAAeAPgDwD8AAB4B/AP//4AAHgP8A///gAAeA/4D//+AAB4D/gP//4AAHgP+AAAHgAAeA/wAAAeAAB4B+AAAB4AAHgBwAAAHgAAeAAAAAAeAAB4AAAAAB4AAHgAAAAAHgAAeAAAAAAeAAB4AAAAAB4AAHgAAAAAHgAAeB////geAAB4P////B4AAHh////+HgAAeD////weAAB4AAAAAB4AAHgAAAAAHgAAeAAAAAAeAAB4AAAAAB4AAHgAAAAAHgAAeAAAAAAeAAB4P////B4AAHh////+HgAAeD////weAAB4H///+B4AAHgAAAAAHgAAeAAAAAAeAAB4AAAAAB4AAHgAAAAAHgAAeAAAAAAeAAB4P//4AB4AAHh///wAHgAAeH///AAeAAB4P//4AB4AAHgAAAAAHgAAeAAAAAAeAAB4AAAAAB4AAHgAAAAAHgAAf//////+AAB///////4AAD///////AAAH//////4AAAAAAAAAAAAAAAAAAAAAAA="
});
export function decodeMark(mode){
 const encoded=contactMasks[mode];
 if(!encoded)throw new Error('Unknown contact mark '+mode);
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 const bytes=[];let buffer=0,bits=0;
 for(const ch of encoded){if(ch==='=')break;const value=alphabet.indexOf(ch);if(value<0)throw new Error('Bad mark data');buffer=(buffer<<6)|value;bits+=6;if(bits>=8){bits-=8;bytes.push((buffer>>>bits)&255);}}
 if(bytes.length!==512)throw new Error('Bad mark dimensions');
 const pixels=[];
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  if(bytes[y*8+(x>>3)]&(1<<(7-(x&7))))pixels.push([x,y]);
 }
 return pixels;
}
