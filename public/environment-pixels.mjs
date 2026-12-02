// Pure deterministic texture generators shared by the worker and fallback.
export function studioPixels() {
  const width=1536,height=768,pixels=new Float32Array(width*height*4);
  const dist=(a,b)=>Math.min(Math.abs(a-b),1-Math.abs(a-b));
  // Separable analytic softboxes. Cache the fourth-power terms, not the
  // final pixels, retaining the original exp(-x-y) and float32 output.
  const columns=Array.from({length:width},(_,x)=>{
    const u=x/width;
    return [.22,.74,.45,.08,.57].map((cx,i)=>Math.pow(dist(u,cx)/[.12,.085,.021,.14,.07][i],4))
      .concat(.55+.45*Math.cos((u-.24)*Math.PI*2)**2);
  });
  const rows=Array.from({length:height},(_,y)=>{
    const v=y/height;
    return [.30,.36,.38,.72,.43].map((cy,i)=>Math.pow((v-cy)/[.24,.25,.27,.11,.30][i],4))
      .concat(Math.exp(-Math.pow((v-.10)/.085,2)));
  });
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=columns[x],b=rows[y];
    const key=Math.exp(-a[0]-b[0]);
    const side=Math.exp(-a[1]-b[1]);
    const edge=Math.exp(-a[2]-b[2]);
    const top=b[5]*a[5];
    const bounce=Math.exp(-a[3]-b[3]);
    const flag=1-.78*Math.exp(-a[4]-b[4]);
    const i=(y*width+x)*4;
    pixels[i]=(.065+key*3.55+side*.74+edge*1.8+top*.83+bounce*.18)*flag;
    pixels[i+1]=(.080+key*3.32+side*.94+edge*2.15+top*.91+bounce*.13)*flag;
    pixels[i+2]=(.105+key*2.98+side*1.22+edge*2.42+top*.98+bounce*.10)*flag;
    pixels[i+3]=1;
  }
  return {pixels,width,height};
}

export function atmospherePixels(){
  const w=1024,h=512,pixels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/(h-1);
    const horizon=Math.exp(-Math.pow((v-.53)/.085,2));
    const halo=(.5+.5*Math.cos((u-.64)*Math.PI*2))*horizon;
    const mist=Math.exp(-Math.pow((v-.548)/.021,2))*(.5+.5*Math.cos((u-.61)*Math.PI*2));
    const upper=Math.max(0,1-v);
    const i=(y*w+x)*4;
    pixels[i]=Math.round(12+4*upper+15*horizon+7*halo+13*mist);
    pixels[i+1]=Math.round(15+5*upper+19*horizon+10*halo+17*mist);
    pixels[i+2]=Math.round(21+7*upper+28*horizon+14*halo+24*mist);
    pixels[i+3]=255;
  }
  return {pixels,width:w,height:h};
}
