// Turns the portrait into 3,999 dots (weighted Voronoi stippling), once for a dark page and once for a light one.
// Needs sharp (not a project dependency). Run from the project root.
import sharp from 'sharp';import {writeFileSync} from 'node:fs';
const P=process.cwd(),N=3999,S=512;
const px=await sharp(P+'/public/personal_image.png').greyscale().raw().toBuffer();
const blur=await sharp(P+'/public/personal_image.png').greyscale().blur(16).raw().toBuffer();
const poly=[[0,512],[8,470],[30,400],[62,345],[118,316],[122,298],[160,285],[188,268],[196,250],[186,212],[172,200],[165,165],[176,150],[168,110],[172,70],[205,30],[250,12],[300,20],[338,62],[349,105],[346,160],[356,170],[350,205],[334,226],[322,262],[340,285],[362,305],[430,325],[468,390],[500,470],[506,512]];
const inside=(x,y)=>{let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)r=!r}return r};
const mk=(dark)=>{const w=new Float32Array(S*S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){if(!inside(x,y))continue;const i=y*S+x;
 let l=(px[i]+(dark?.7:1.3)*(px[i]-blur[i]))/255;l=Math.min(1,Math.max(0,(l-.12)/.72));
 const face=Math.exp(-((((x-260)/95)**2+((y-165)/135)**2)**2));const fade=y>400?Math.max(0,1-(y-400)/112):1;
 w[i]=dark?(.035+Math.pow(l,1.55))*(.28+.8*face)*(.15+.85*fade):(.02+Math.pow(1-l,1.5))*(.4+.9*face)*(.1+.9*fade)}return w};
const run=(dark)=>{const w=mk(dark);let seed=5;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const X=[],Y=[];const max=1.3;while(X.length<N){const x=rnd()*S,y=rnd()*S;if(rnd()*max<w[(y|0)*S+(x|0)]){X.push(x);Y.push(y)}}
 const G=8,C=S/G;let mass;for(let it=0;it<70;it++){const b=Array.from({length:C*C},()=>[]);for(let i=0;i<N;i++)b[Math.min(C-1,Y[i]/G|0)*C+Math.min(C-1,X[i]/G|0)].push(i);
  const sx=new Float64Array(N),sy=new Float64Array(N);mass=new Float64Array(N);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=w[y*S+x];if(!v)continue;const cx=x/G|0,cy=y/G|0;let best=-1,bd=1e9;for(let r=0;r<C;r++){if(best>=0&&(r-1)*G>Math.sqrt(bd))break;for(let j=cy-r;j<=cy+r;j++)for(let i=cx-r;i<=cx+r;i++){if(i<0||j<0||i>=C||j>=C||(Math.abs(i-cx)!==r&&Math.abs(j-cy)!==r))continue;for(const k of b[j*C+i]){const d=(X[k]-x-.5)**2+(Y[k]-y-.5)**2;if(d<bd){bd=d;best=k}}}}
   sx[best]+=v*(x+.5);sy[best]+=v*(y+.5);mass[best]+=v}
  for(let i=0;i<N;i++)if(mass[i]){X[i]=sx[i]/mass[i];Y[i]=sy[i]/mass[i]}}
 const out=Buffer.alloc(N*3);let svg='';for(let i=0;i<N;i++){const k=(Y[i]|0)*S+(X[i]|0),l=px[k]/255;out[i*3]=X[i]/2;out[i*3+1]=Y[i]/2;out[i*3+2]=px[k];const r=dark?.75+1.5*l:2.1-1.2*l;svg+='<circle cx="'+X[i].toFixed(1)+'" cy="'+Y[i].toFixed(1)+'" r="'+r.toFixed(2)+'"/>'}
 return[out,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="900" height="900"><rect width="512" height="512" fill="'+(dark?'#0e2830':'#e4eeec')+'"/><g fill="'+(dark?'#eaf2ef':'#0b2027')+'">'+svg+'</g></svg>']};
const [a,A]=run(true),[b,B]=run(false);writeFileSync(P+'/public/img/dots.bin',Buffer.concat([a,b]));
console.log('public/img/dots.bin written');
