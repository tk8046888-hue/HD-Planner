import {crc32,deflateSync} from 'node:zlib'
function uint(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(name,data){
 const content=Buffer.concat([Buffer.from(name),data])
 return Buffer.concat([uint(data.length),content,uint(crc32(content))])
}
// Rasterize Bloom's eight-petal mark with a mask-safe margin.
export function icon(size){
 const pixels=Buffer.alloc(size*(1+3*size))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const rgb=[0,0,0]
  for(const u of [.25,.75])for(const v of [.25,.75]){
   const a=(x+u)/size-.5,b=(y+v)/size-.5,r=Math.hypot(a,b)
   const theta=Math.atan2(a,b),step=Math.PI/4,t=theta-step*Math.round(theta/step)
   const petal=((r*Math.cos(t)-.20)/.17)**2+(r*Math.sin(t)/.098)**2<=1
   const color=r<.094?[242,206,131]:petal?[222,233,206]:[52,72,59]
   color.forEach((c,i)=>rgb[i]+=c/4)
  }
  pixels.set(rgb,y*(1+3*size)+1+x*3)
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(size),uint(size),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))])
}
