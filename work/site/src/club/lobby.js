import {$,$$,ui,api,esc,db,me,icon,btn,tool,val,seal,getName,myIcon,setName,generate,sealNames,dialog,close,toast,copy,confirmIt,title,active,disabled,saveURL,prefs,sound,save,mute,names,games,human,date,setPage,now} from './shared.js'
import {apply,index,themeList} from './themes.js'
import {redeemPlayer,resumePlayer} from '../room-join.js'
import {lobbyLookup,pendingSeat} from '../room-creation.js'
import {pager,recordsLoader} from '../history.js'
import {artwork} from './figures.js'
const ornament=`<svg class="bough" width="116" height="22" viewBox="0 0 116 22" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 11h81l8-6 7 6-7 6-8-6M99 11l6-6 6 6-6 6-6-6zM55 15h18l4-4M30 7h30l4 4"/><path d="M102 11l3-3 3 3-3 3z" fill="currentColor"/></svg>`
const lockup=`<div class="lockup" aria-label="棋室">${ornament}<strong>棋室</strong>${ornament}</div>`
const tag=()=>`<button type="button" class="userTag" data-a="profile" title="棋手资料">${seal(myIcon())}<span>${esc(getName()||'取个棋名')}</span>${icon('down',15)}</button>`
export function header(){
 const home=ui.page==='hall',k=ui.kind
 let center=home?lockup:`<div class="gameLogo">${k==='hall'?'历史记录':names[k]}${ui.page==='review'?'<small>复盘</small>':''}</div>`
 const back=ui.edit?'返回房间':ui.page==='review'?'历史记录':'棋室'
 $('#head').innerHTML=`<div class="headLeft">${home?tag():btn('back',back,'flat back','back')}</div>${center}<nav aria-label="设置">${!home&&k!=='hall'?tool('rules','help','对局规则'):''}${tool('mute',prefs.muted?'muted':'sound',prefs.muted?'开启音效':'静音')}${document.fullscreenEnabled?tool('full','full','切换全屏'):''}${tool('settings','settings',k==='hall'?'音效与特效':'主题与音效')}</nav>`
}
export function hall(){
 setPage('hall');ui.edit=false;apply('hall');header();title('棋室');saveURL('')
 $('#stage').innerHTML=`<section class="posters" aria-label="选择棋种">${games.map((k,i)=>`
  <button type="button" class="poster p-${k}" data-a="choose" data-v="${k}" aria-label="${names[k]}" style="--i:${i}">
   <picture><source media="(max-width:1050px)" srcset="${artwork}banner-${k}.webp"><img alt="" src="${artwork}cover-${k}.webp" decoding="async" ${artwork.includes('lite')?'fetchpriority="low"':i<2?'fetchpriority="high"':''}></picture>
   <span class="posterTrim"></span>
   <span class="caption"><strong>${names[k]}</strong><span>${icon('users',16)}${k==='flight'?'2–4 人':k==='estate'?'2–6 人':k==='star'?'2 / 3 / 4 / 6 人':k==='army'?'2 / 4 人':'双人对弈'}</span></span><i class="enter">${icon('arrow',21)}</i>
  </button>`).join('')}</section>
 <div id="current" aria-live="polite"></div>
 <div class="hallLinks">
  ${btn('join','加入房间','primary hallJoin','join')}
  ${btn('history','历史记录','hallHistory','clockBack')}
 </div>`
 showActive()
}
export function showActive(uncertain=false){
 const el=$('#current'),room=ui.home?.active,pending=ui.home?.rematch
 if(!el)return
 const state=room?ui.home.kind+room:pending?'again'+pending.code:uncertain?'retry':pendingSeat()?'pending':'empty'
 if(el.dataset.state===state)return
 el.dataset.state=state
 el.innerHTML=room?btn('resume',`返回${names[ui.home.kind]}房间　${human(room)} ${icon('arrow',16)}`,'resume'):
  pending?btn('resume',`等待${names[pending.kind]}再战　${human(pending.code)} ${icon('arrow',16)}`,'resume'):
  uncertain?btn('checkRoom','房间状态待确认 · 重试','resume'):
  pendingSeat()?btn('checkRoom','正在核实房间状态…','resume'):''
}
const checkHall=lobbyLookup(()=>api('home',{},null,6000),data=>{
 ui.home={active:data.active,kind:data.kind,rematch:data.rematch,stats:data.stats||ui.home?.stats||{}}
 showActive()
},()=>showActive(true))
export function refreshHall(lookup){if(ui.page==='hall')return checkHall($('#current'),lookup)}
export async function fetchHome(){
 const n=++ui.snap
 if(ui.page==='hall')return refreshHall()
 const data=await api('home')
 if(n!==ui.snap)return
 ui.home=data;showActive()
 if(ui.page==='history'&&$('#summary'))$('#summary').innerHTML=totals(ui.gameFilter)
}
export function nameDialog(action){
 ui.afterName=action
 ui.icon=myIcon()
 dialog('name',getName()?'编辑棋手':'先取个棋名',`<form id="nameForm">
  <div class="sealChoices">${sealNames.map((t,i)=>btn('pickSeal',seal(i),'flat'+active(i===ui.icon),'',val(i)+' aria-label="选用'+t+'印"')).join('')}</div>
  <div class="row"><input aria-label="棋名" autocomplete="nickname" minlength="1" maxlength="24" autofocus placeholder="输入 1 至 12 个字" value="${esc(getName()||generate())}" name="player">${tool('random','swap','换个棋名')}</div>
  <button type="submit" class="btn primary wide">${getName()?'保存棋名':'进入棋室'} ${icon('arrow')}</button>
  ${!getName()?btn('redeem','从另一台设备接续','flat wide','link'):''}</form>`)
 $('#nameForm input').select()
}
export function withName(cb){if(!getName())return nameDialog(cb);return cb()}
export async function submitName(form){
 const name=form.player.value.trim().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'')
 if(!name||[...name].length>12)throw Error('棋名需要 1 至 12 个字')
 setName(name,ui.icon)
 const cb=ui.afterName;ui.afterName=null;close();header()
 if(cb)return cb()
}
function totals(kind){
 const st=ui.home?.stats[kind]||{total:0,wins:0,losses:0,draws:0,streak:0}
 return `<div class="totals">${[[st.total,'对局'],[st.wins,'胜'],[st.losses,'负'],[st.draws,'和'],[st.total?Math.round(st.wins/st.total*100)+'%':'—','胜率'],[st.streak,'连胜']].map(([n,name])=>`<span><b>${n}</b>${name}</span>`).join('')}</div>`
}
export function profile(){
 if(!getName())return nameDialog(null)
 dialog('profile','棋手资料',`<div class="person">${seal(myIcon())}<b>${esc(getName())}</b>${tool('editName','edit','编辑棋手')}</div>${totals('all')}
 <div class="statsRows">${games.map(k=>{
  const st=ui.home?.stats[k]
  return btn('recordsByGame',`<span>${names[k]}</span><small>${st?st.wins+' 胜　'+st.losses+' 负　'+st.draws+' 和':'暂无对局'}</small>${icon('go',16)}`,'flat statRow','',val(k))
 }).join('')}</div><div class="actions">${btn('issue','生成接续码','','link')}${btn('redeem','接续棋手','','swap')}</div>`)
}
export function redeem(){
 dialog('redeem','接续棋手',`<p class="hint">在原设备的棋手资料中生成接续码，输入后可接着下棋和查看棋谱。${getName()?'本设备将改用原设备的身份，历史记录不会合并。':''}</p>
 <form id="redeemForm"><input name="pair" inputmode="numeric" placeholder="10 位接续码" maxlength="14" autocomplete="off" autofocus required><button type="submit" class="btn primary wide">确认接续</button></form>`)
}
export async function issue(){
 const opener=$('[data-a=issue]')
 const {pairCode,until}=await api('pairIssue',me())
 if(!opener?.isConnected)return
 dialog('pair','接续码',`<p class="hint">仅在你自己的另一台设备输入。持码者可以使用这位棋手的身份、对局和棋谱。</p><div class="joinCode">${pairCode.slice(0,5)+' '+pairCode.slice(5)}${tool('copy','copy','复制接续码',val(pairCode))}</div><div id="expiry"></div>${btn('revoke','作废接续码','wide')}`)
 const tick=()=>{if($('#expiry'))$('#expiry').textContent=until<=now()?'已过期':Math.ceil((until-now())/1000)+' 秒内有效，仅可使用一次'}
 tick();clearInterval(ui.pairTimer);ui.pairTimer=setInterval(tick,1000)
}
export async function enterCode(form){
 const next=ui.afterName,q=new URLSearchParams(location.search)
 const value=await redeemPlayer(api,form,form.pair.value)
 if(!value)return
 ui.afterName=null;ui.home=null;close();header()
 if(value.active&&!(q.has('room')&&q.get('watch')==='1'))return resumePlayer(value)
 // Complete the very same invitation (including watch/password handling).
 // Reloading would treat the new device as an already seated browser.
 if(next)return next()
 location.replace('/')
}
export function joinDialog(code='',info=null,watch=false,msg=''){
 ui.joining++;ui.joinInfo=info
 const locked=info?.locked
 dialog('join',info?names[info.kind]+' · 加入房间':'加入房间',`<form id="joinForm">
 <label class="field">房间号<input name="code" value="${esc(code)}" inputmode="numeric" placeholder="6 位房间号" autofocus required autocomplete="off"></label>
 ${locked?`<label class="field">房间密码<input type="password" inputmode="numeric" autocomplete="off" name="password" placeholder="4 至 8 位数字" maxlength="8" required></label>`:''}
 ${!info||info.watch?`<label class="tick"><input name="watch" type="checkbox" ${watch?'checked':''}>以观战身份进入</label>`:''}
 <div class="formMsg" role="status">${esc(msg)}</div>
 <button type="submit" class="btn primary wide">${icon('join')} 进入房间</button></form>`)
 if(locked)$('#joinForm input[name=password]').focus()
}
export function settings(){
 const k=ui.kind
 const items=k!=='hall'?`<h3>棋室场景</h3><div class="themes">${themeList(k).map(({title,img,text},i)=>`<button type="button" class="themePick ${active(i===index(k))}" data-a="theme" data-v="${i}" title="${text}"><img src="${img}" alt=""><b>${title}</b></button>`).join('')}</div>
 <div id="material">${themeList(k)[index(k)].text}</div>`:''
 const slide=(name,label)=>`<label class="slider"><span>${label}</span><input type="range" min="0" max="100" step="1" value="${prefs[name]}" data-vol="${name}"><output>${prefs[name]}</output></label>`
 dialog('settings',k==='hall'?'音效与特效':'主题与音效',`${items}
 <div class="pref"><span>音效</span>${btn('soundOn',prefs.muted?'已静音':'已开启','compact',prefs.muted?'muted':'sound')}</div>
 ${slide('board','棋盘')+slide('finish','终局')}
 <div class="pref"><span>特效</span><div class="seg">${[['full','全开'],['lite','轻量'],['off','关闭']].map(([v,n])=>btn('power',n,active(v===prefs.fx),'',val(v))).join('')}</div></div>
 ${navigator.vibrate?`<label class="tick"><input type="checkbox" id="haptic" ${prefs.haptic?'checked':''}>触感反馈</label>`:''}
 ${k!=='hall'?btn('demo','预览终局特效','primary wide','play'):''}
 <div class="about">${k!=='hall'?btn('rules','对局规则','flat','help'):''}<a target="_blank" rel="noopener" href="/license.txt">开源许可</a></div>`,'preferences')
}
const guides={
 flight:[['起飞','2 至 4 人，每人四架飞机。默认掷出 6 点可从机库进入起飞坪，也可用来移动在途飞机。起飞不额外前进。没有能动的飞机时自动换人。'],['飞行','点击可用的飞机沿箭头飞行。同色格再跳 4 格，虚线入口能飞跃 12 格。跳到入口就继续飞跃，直接到入口则先飞跃再跳格。'],['撞机与编队','落点上所有敌机返回机库，跳格、飞跃各段的落点都算。飞跃还会击回虚线穿过的敌方跑道上的飞机。叠在一起的己方飞机可单独或一起出发。'],['抵达','掷出 6 点可再掷，连续第三个 6 停飞换人。进入同色终点跑道后必须刚好抵达旗帜，多出的点数向回折返。四架率先到齐获胜。'],['掷骰','点数由房间统一生成，掷骰不可悔棋。沙盘中可指定点数，只在本地试飞。']],
 estate:[['云湾市','2 至 6 人，默认各有 1500。掷两枚骰子沿箭头前进，每次经过启航领取 200。同点再掷一次，连续三次同点直接送往拘留所。'],['地契与拍卖','停在空地可买入，也可发起公开拍卖。由下一家开始轮流出价，发起人也能参与。退出本次竞拍后不能再出价。最高出价者买入，无人出价则流拍。'],['经营','到对手的地块自动交租。集齐同色街区，未建空地租金翻倍，车站单独计价。掷骰前可在资产中均衡建造，住宅四栋后可升级酒店。点击地图任一格查看规则和费用。'],['现金与交易','建筑按半价卖回。整组清空建筑可按地价一半抵押，赎回需多付 10%。抵押地不收租。每次掷骰前可发三次提案，双方可交换现金和未抵押、整组无建筑的地契。'],['事件与拘留','海风与商讯分别抽牌，各八张，抽完重洗。正常停在拘留所为探访。被送入后可付 50、使用出所卡或尝试掷出同点。第三次失败须交 50，然后按点数行进。掷同点出所不再加掷。'],['结算','欠款时可卖房、抵押筹款或破产。破产时剩余地契转入债权人名下，欠银行则由银行收回。认输与超时归还银行。最后一人胜。限轮局期满按现金、地契原价、建筑原价求和，抵押地折半，同分判和。'],['掷骰','掷骰和抽牌由房间生成，不能撤回或重掷。沙盘可指定点数，复盘保留实际结果。']],
 army:[['布阵','红军先手。四人时红黄结盟、蓝绿结盟，不能攻击对家。每人 25 枚，行营留空，军旗必须放进大本营。炸弹不可在第一排，地雷只能在最后两排。布阵时依次点两个位置互换。'],['行军','公路一步，铁路沿直线或弧线直达，不能越子。工兵在畅通铁路可转弯。行营内的棋子不能被进攻，已进任意大本营的棋子都不能移动。'],['交战','司令、军长、师长、旅长、团长、营长、连长、排长、工兵依次由大到小。大吃小，同级同归于尽。司令阵亡亮军旗。炸弹遇任何子同归于尽。'],['地雷','仅工兵能排雷并存活。炸弹与地雷同时消失，其他棋子碰雷阵亡，地雷留在原位。'],['出局','任一大本营的棋子被消灭或没有合法走法，该军立即出局。四人时对家继续，直到仅剩一队。连续 120 手无交战判和。']],

 gobang:[['落子','双方在交叉点放下一枚棋子。无让子时黑方先行。'],['胜负','横、竖、任一斜向先连成五子即胜。自由连五允许超过五子，正好五子模式中长连不算胜。两种均无禁手。'],['让子','黑方在星位预放 1 至 4 子，再由白方行棋。']],
 go:[['落子与提子','在空交叉点落子。上下左右相连为一块，无气时被提走。禁止自填和重复先前的全盘局面，允许停一手。'],['收官与数子','连续两次停着进入数子。点击一块棋标记死子，再点取消。双方确认后按活子和围空总和计分，白方加贴目。中立空点不计分。有争议可继续下。'],['让子','黑方可在固定星位预放 1 至 9 子，有让子时白先，贴目由房主单独设定。']],
 chess:[['行棋','白方先行。点棋子再点目标格。绿点可走，红圈可吃。王不能处于被攻击的格子。'],['特殊走法','王车易位时将王横移两格。兵可在对方兵走两格后的下一手吃过路兵，到底线可升为后、车、象、马。'],['胜负与和棋','将死获胜，无合法走法且未被将军为逼和。支持常见子力不足、三次重复与 50 回合申请和棋，五次重复或 75 回合自动和棋。让子局可移除非王棋子。']],
 star:[['目标','六角星跳棋，支持 2、3、4、6 人。将己方全部弹珠送入正对面的三角营地，先完成者获胜。自己的目标孔带虚线。'],['移步与连跳','每手可平移至相邻空位，或沿直线越过一颗弹珠，可连续跳、转向，被跳过的棋子保留。相邻跳只跳紧邻弹珠，等距跳允许隔空，前后空位数必须相同。'],['连跳路线','直接选终点会自动取可行路线。打开逐跳模式可自选每个落点，再按“落定”。让子会减少对应人的出发弹珠。多人超时或认输只会退出该席，其余棋手继续。']]
}
export function guide(){
 const k=ui.kind
 dialog('rules',names[k]+'规则',`<div class="guide">${[...guides[k],['好友房','局时与步时取先到者，局时为零时不限总时长。悔棋需所有仍在对局的棋手同意。沙盘只在本机试走，正式对局照常计时。']].map(([a,b])=>`<h3>${a}</h3><p>${b}</p>`).join('')}</div>`)
}
export function historyPage(k='all',keep=false){
 setPage('history');ui.edit=false;apply('hall');header();title('历史记录');saveURL('history=1')
 ui.gameFilter=k
 $('#stage').innerHTML=`<div class="archive panel"><div class="gametabs">${['all',...games].map(g=>btn('filter',names[g]||'全部',active(g===k),'',val(g))).join('')}</div>
 <div id="summary"></div>
 <div class="filters"><input id="opponent" value="${esc(ui.nameFilter)}" maxlength="60" placeholder="搜索对手或房间号" aria-label="搜索对手或房间号"><div class="dayPicker"><input id="pickDate" type="date" aria-label="日期" value="${ui.date}" data-empty="${!ui.date}"><span aria-hidden="true">全部日期</span></div><select id="outcome" aria-label="胜负">${['','胜','负','和'].map(x=>`<option value="${x}" ${x===ui.outcome?'selected':''}>${x||'全部结果'}</option>`).join('')}</select>${tool('clearFilters','reset','重置筛选')}</div>
 <div id="archiveNav"></div><div id="historyRows">正在读取棋谱…</div><div id="archiveBottom"></div></div>`
 return Promise.all([fetchHome(),showRecords(keep?'keep':'reset')])
}
const loadRecords=recordsLoader(api,(rows,data)=>{
 const nav=pager(data)
 $('#archiveNav').innerHTML=nav
 $('#archiveBottom').innerHTML=data.pages>1?nav:''
 const filtered=ui.date||ui.outcome||ui.nameFilter.trim()
 rows.innerHTML=data.games.map(g=>`<button type="button" class="record" data-a="review" data-v="${esc(g.game)}" data-kind="${g.kind}">
  <span class="resultSeal r${g.outcome}">${g.outcome}</span><span class="rsName">${names[g.kind]}<small>${date(g.ended,true)}</small></span>
  <b>${g.players.map(p=>esc(p.name)).join(' <i>·</i> ')}</b>
  <span>${esc(g.result.call||g.result.reason)}<small>${g.count} 手 · ${esc(g.code)}</small></span>
  <span class="rowOpen">复盘 ${icon('go',15)}</span></button>`).join('')||
 `<div class="empty">${icon('book',44)}<h3>${filtered?'没有匹配的对局':'尚无棋谱'}</h3><p>${filtered?'换个筛选条件再试。':'对局结束后，在这里复盘和分析每一步。'}</p>${btn(filtered?'clearFilters':'back',filtered?'清除筛选':'返回棋室')}</div>`
})
export function showRecords(target='reset',delay=0){
 if(ui.page!=='history'||!$('#historyRows'))return
 if(ui.home)$('#summary').innerHTML=totals(ui.gameFilter)
 return loadRecords({kind:ui.gameFilter,q:ui.nameFilter,date:ui.date,outcome:ui.outcome},target,delay)
}
