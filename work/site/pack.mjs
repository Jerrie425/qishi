// Only allow known game sounds. Fail the build if a stray recording is present.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dir=new URL('./public/audio/',import.meta.url)
const names='take clack hit swing shock dart finish stamp horse shot gate sword water'.split(' ')
const allowed=new Set([...names.map(x=>x+'.mp3'),'effects.bin'])
for(const file of readdirSync(dir))if(!allowed.has(file)&&!file.startsWith('.'))throw Error('未登记的音频文件 '+file)
const chunks=[],table={}
let offset=0
for(const key of names){
 const bytes=readFileSync(new URL(key+'.mp3',dir))
 chunks.push(bytes)
 table[key]=[offset,bytes.length]
 offset+=bytes.length
}
const bin=Buffer.concat(chunks),v=createHash('sha256').update(bin).digest('hex').slice(0,12)
writeFileSync(new URL('effects.bin',dir),bin)
writeFileSync(new URL('./src/tracks.js',import.meta.url),'export const tracks='+JSON.stringify(table)+'\nexport const pack="/audio/effects.bin?v='+v+'"\n')
