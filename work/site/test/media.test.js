import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tracks,pack} from '../src/tracks.js'
import {physicalIP,argumentsFor,findURL} from '../tunnel.mjs'
const read=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const effects='take clack hit swing shock dart finish stamp horse shot gate sword water'.split(' ')
test('音效文件和索引只包含 13 个非语言音效',()=>{
 assert.deepEqual(Object.keys(tracks).sort(),effects.slice().sort())
 assert.deepEqual(readdirSync(new URL('../public/audio/',import.meta.url)).sort(),[...effects.map(k=>k+'.mp3'),'effects.bin'].sort())
})
test('浏览器加载的合并包逐字节对应保留的效果音，没有额外片段',()=>{
 const bin=read('audio/effects.bin')
 assert.equal(pack,'/audio/effects.bin?v='+createHash('sha256').update(bin).digest('hex').slice(0,12))
 let head=0
 for(const key of effects){
  const [offset,length]=tracks[key]
  assert.equal(offset,head)
  const data=read('audio/'+key+'.mp3')
  assert.deepEqual(bin.subarray(offset,offset+length),data)
  head+=data.length
 }
 assert.equal(head,bin.length)
})
test('站点名称、可见设置项和音效状态',()=>{
 const page=read('index.html').toString(),app=read('app.js').toString()
 assert.match(page,/<title>象棋<\/title>/)
 assert.match(page,/lang="zh-CN"/)
 assert.doesNotMatch(app,/speechSynthesis|SpeechSynthesisUtterance|group[01]\.bin|data-vol=.voice|\.voice\b/)
 assert.ok(read('assets/xiangqi-title.webp').length>500)
 assert.ok(read('assets/xiangqi-logo.webp').length>500)
})
test('五套棋盘、翻转棋盘和棋子图集都有独立资源',()=>{
 const ids=['','ink-','snow-','dunes-','stars-']
 const hashes=new Set()
 for(const id of ids)for(const kind of ['board','reverse','pieces']){
  const b=read('assets/'+id+kind+'.webp')
  assert.equal(b.toString('ascii',8,12),'WEBP')
  hashes.add(createHash('sha256').update(b).digest('hex'))
 }
 assert.equal(hashes.size,15)
})
test('Wi-Fi 改址后使用新接口，忽略回环、隧道和无效的局域网地址',()=>{
 const ip=address=>({address,internal:false,family:'IPv4'})
 for(const source of ['192.168.10.17','172.20.10.5','10.1.0.4']){
  const detected=physicalIP({lo0:[ip('127.0.0.1')],utun1:[ip('198.18.0.1')],en1:[ip('169.254.1.1')],en0:[ip(source)]})
  assert.equal(detected,source)
  const args=argumentsFor(detected,8319)
  assert.equal(args[args.indexOf('--edge-bind-address')+1],source)
  assert.equal(args.at(-1),'http://127.0.0.1:8319')
 }
 assert.equal(physicalIP({}), '')
 assert.ok(!argumentsFor('',8319).includes('--edge-bind-address'))
})
test('临时域名与连接状态分开处理',()=>{
 assert.equal(findURL('Visit https://test-game-123.trycloudflare.com  |'),'https://test-game-123.trycloudflare.com')
 for(const txt of ['Registered tunnel connection','http://test.trycloudflare.com','https://trycloudflare.com','http://127.0.0.1:8319'])assert.equal(findURL(txt),'')
})
