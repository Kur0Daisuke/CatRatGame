import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {unlockHat} from './wardrobe.js';
import {sites,caches,price} from './royalMarket.js';
import {JOB_IDS} from './eveningRules.js';
import '../styles/royalMarket.css';

const word=(id,n)=>t('market.'+id,{n});
const range=(p,a)=>Math.hypot(p.x-a.x,p.z-a.z);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');

// Draw on parchment in world coordinates. North is the palace.
function chart(canvas,points,known,cat,objective,work=[]){
    const c=canvas.getContext('2d');
    c.setTransform(16,0,0,16,416,416);
    c.fillStyle='#e1bd7e';c.fillRect(-26,-26,52,52);
    c.strokeStyle='#90592e50';c.lineWidth=.07;
    for(let i=-24;i<=24;i+=3){
        c.beginPath();c.moveTo(i,-25);c.lineTo(i,25);c.moveTo(-25,i);c.lineTo(25,i);c.stroke();
    }
    const box=(x,z,w,d,fill)=>{
        c.fillStyle=fill;c.fillRect(x-w/2,z-d/2,w,d);c.strokeStyle='#633a21';c.lineWidth=.13;c.strokeRect(x-w/2,z-d/2,w,d);
    };
    for(const s of [-1,1])for(const x of [8.8,18.8])for(let i=0;i<5;i++){
        const z=18-i*8.5;
        box(x*s,z,6.2,5.4,'#c28e54');box(x*s,z,5.5,4.7,'#d9a961');
        box(x*s,z,4.3,.24,'#81502d');
    }
    for(let x=-24;x<24;x+=.76)box(x,-11,.14,1.58,'#895528');
    for(const z of [-11.43,-10.57])box(0,z,49,.09,'#70402b');
    box(0,-22.1,24,4.6,'#b78348');
    for(const x of [-10,-6,0,6,10])box(x,-22,3.5,4.9,'#98613f');
    box(0,23.5,6,2,'#a57342');
    const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();};
    dot(0,1,2.38,'#699996');dot(0,1,1.6,'#97bdb3');
    // Veil streets outside the surveyed districts.
    const fog=document.createElement('canvas');fog.width=fog.height=832;
    const f=fog.getContext('2d');f.setTransform(16,0,0,16,416,416);
    f.fillStyle='#483321a6';f.fillRect(-26,-26,52,52);f.globalCompositeOperation='destination-out';
    for(const p of [...known,cat]){
        const g=f.createRadialGradient(p.x,p.z,4,p.x,p.z,10);
        g.addColorStop(0,'black');g.addColorStop(1,'transparent');f.fillStyle=g;f.fillRect(p.x-10,p.z-10,20,20);
    }
    c.drawImage(fog,-26,-26,52,52);
    c.textAlign='center';c.textBaseline='middle';c.font='bold 1.48px Georgia';
    points.forEach((p,i)=>{
        dot(p.x,p.z,1.21,p.id===objective?'#bc481e':known.includes(p)?'#6e241d':'#5b4938');
        c.fillStyle='#ffedbd';c.fillText(p.id===objective?'!':known.includes(p)?String(i+1):'?',p.x,p.z+.07);
    });
    // What is still to be done on the last evening.
    for(const p of work){c.save();c.translate(p.x,p.z);c.rotate(Math.PI/4);c.fillStyle='#e8a92c';c.strokeStyle='#5a2a10';c.lineWidth=.18;c.fillRect(-.62,-.62,1.24,1.24);c.strokeRect(-.62,-.62,1.24,1.24);c.restore();}
    c.strokeStyle='#fff1bd';c.lineWidth=.22;dot(cat.x,cat.z,.72,'#047573');
    c.fillStyle='#fff0c0';c.font='bold 2px Georgia';c.fillText('↑ N',21,-22);
}
export function createCommerce({city,story,objectives,wallet,player,camera,lock,refresh,mapKey,enabled}){
    const {market:trade,profile}=wallet,s=profile.market,cat=player.container.position;
    const shade=city.shops.at(-1);
    const badge=document.createElement('button'),panel=document.createElement('section');
    badge.className='royal-purse';panel.className='royal-paper';
    panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    badge.hidden=panel.hidden=true;document.body.append(badge,panel);
    let mode='',shop=null,pending='',clock=0,returning=false,notice='',left=0,discovered=false;
    const start=new T.Vector3(),end=new T.Vector3(),original=new T.Quaternion(),turn=new T.Quaternion();
    const cacheMeshes=caches.map(p=>city.scene.getObjectByName('cache-'+p.id));
    const available=p=>trade.owns(p.id)&&!s.dug.includes(p.id);
    const chest=()=>caches.find(p=>available(p)&&range(cat,p)<=1.5);
    const counter=()=>city.shops.find(p=>Math.abs(cat.z-p.z)<1.34&&Math.abs(cat.x-p.x)<1.72);
    const money=()=>s.tokens+'  '+word('tokens')+'   ·   '+profile.bank+'  '+word('bank');
    const choices=()=>Array.from(panel.querySelectorAll('button:not(:disabled)'));
    function focus(i){
        const buttons=choices(),b=buttons[(i+buttons.length)%buttons.length];
        b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest'});
    }
    function render(msg='',at=0){
        const map=mode==='map';
        panel.classList.toggle('is-atlas',map);
        panel.innerHTML='<header><small></small><h2></h2></header><div class="royal-scroll"></div><footer aria-live="polite"></footer><button class="royal-close">×</button>';
        const find=q=>panel.querySelector(q),body=find('.royal-scroll');
        const heading=word(map?'map':shop.id);
        panel.setAttribute('aria-label',heading);
        find('h2').textContent=heading;
        find('small').textContent=money();
        const closeButton=find('.royal-close');
        closeButton.setAttribute('aria-label',word('close'));closeButton.onclick=close;
        const note=(text,parent=body)=>{const p=document.createElement('p');p.textContent=text;parent.append(p);};
        const action=(id,label,info,cost,done=false,dear=false)=>{
            const b=document.createElement('button');b.className='royal-row'+(dear?' is-dear':'')+(pending===id?' is-sure':'');b.dataset.item=id;
            b.innerHTML='<span><strong></strong><small></small></span><b></b>';
            b.querySelector('strong').textContent=label;
            b.querySelector('small').textContent=info;
            b.querySelector('b').textContent=pending===id?'✓ '+word('confirm'):cost;
            b.disabled=done;b.onclick=()=>choose(id);body.append(b);
        };
        if(map){
            const points=[...sites,...(discovered?[shade]:[]),...caches.filter(available)];
            const known=points.filter(p=>s.visited.includes(p.id)||p===shade||available(p));
            const objective=s.delivery?'collector':'';
            const work=story.allied&&!story.evening.met?story.evening.places():[];
            const canvas=document.createElement('canvas');canvas.width=canvas.height=832;
            body.append(canvas);chart(canvas,points,known,cat,objective,work);
            const legend=document.createElement('div');body.append(legend);
            note('●  '+word('you'),legend);
            for(const [i,p] of points.entries()){
                const marked=p.id===objective;
                if(!marked&&!known.includes(p))continue;
                note((marked?'!':known.includes(p)?i+1:'?')+'   '+word(marked||known.includes(p)?p.id:'unknown'),legend);
            }
            if(known.length<points.length)note('?   '+word('unknown')+'  × '+(points.length-known.length),legend);
            const next=objectives().find(([,done])=>!done),{evening}=story;
            if(story.allied&&!evening.met){
                note(t('eve.title'),legend);
                if(evening.all)note('◆  '+t('eve.plaza'),legend);
                else for(const id of JOB_IDS)note((evening.done(id)?'✓  ':'◆  ')+t('eve.'+id),legend);
            }else note(next?t('five.next')+' · '+t('five.'+next[0]):t('five.wait'),legend);
            if(s.delivery)note('!  '+word('deliver'),legend);
            if(trade.owns('letter'))note(word('secret'),legend);
            for(const id of Object.keys(s.effects))if(s.effects[id]>0)note(word(id)+' · '+Math.ceil(s.effects[id])+'s',legend);
        }else{
            const orders=s.orders[shop.id];
            if(story.allied)note(t('five.sale'));
            note(word(orders%3===2?'sale':orders?'again':shop.id+'Hi'));
            for(const item of shop.stock){
                const owned=trade.owns(item),seconds=Math.ceil(s.effects[item]||0);
                const info=['velvet','jade'].includes(item)?'hatInfo':['lantern','ruby'].includes(item)?'lampInfo':item+'Info';
                action(item,word(item),word(item==='letter'&&owned?'secret':info),owned?word('owned'):seconds?seconds+'s':'♛ '+price(s,shop.id,item),owned||seconds>0,s.tokens<price(s,shop.id,item));
            }
            if(shop.id==='bread'&&!s.delivery&&!s.delivered)action('delivery',word('deliver'),'','!');
            if(shop.id==='collector'&&s.delivery)action('delivery',word('finish'),'','!');
        }
        action('exchange',word('exchange'),'','⇄',false,profile.bank<250);
        find('footer').textContent=wallet.failed?word('save'):msg||(map?word('earn'):'');
        panel.hidden=false;focus(at);
        if(map&&!pending)body.scrollTop=0;
    }
    function choose(id){
        const index=choices().findIndex(b=>b.dataset.item===id);
        if(id!=='delivery'&&id!==pending){pending=id;render('',index);return;}
        pending='';
        let message='';
        if(id==='exchange'){
            if(trade.exchange())message=word('gained',5);
        }else if(id==='delivery'){
            const result=trade.delivery(shop.id);
            if(result)message=result===true?word('deliver'):word('gained',result);
        }else{
            const result=trade.buy(shop,id);
            if(result){
                if(['velvet','jade'].includes(id))unlockHat(id,{silent:true});
                if(['lantern','ruby'].includes(id))refresh();
                message=result.prize?'+'+result.prize+' '+word('bank'):id==='letter'?word('secret'):word('paid')+' · '+word(id);
            }
        }
        if(message)gameSfx.tutorialSound('success');
        render(message||word('short'),index);
    }
    function open(p){
        if(mode||!enabled())return;
        trade.discover(cat);
        mode=p?'shop':'map';shop=p;clock=0;pending='';returning=false;
        badge.hidden=true;city.life.clear();lock(true);
        document.body.classList.add('market-open');
        if(document.pointerLockElement)document.exitPointerLock();
        if(!p){render();return;}
        const v=p.vendor,side=Math.sign(p.x);
        if(v){
            v.yaw=-side*Math.PI/2;v.look=cat;v.speaking=true;v.walking=false;
        }
        gameSfx.playRatSqueak();
        start.copy(camera.position);original.copy(camera.quaternion);
        const z=v?.z??p.z;
        end.set(p.x-side*1.04,1.04,z+.36*side);
        const portrait=innerWidth/innerHeight<.8;
        const aim=new T.Vector3(p.x+side*.58,portrait?.24:.62,z+side*(portrait?0:.53));
        turn.setFromRotationMatrix(new T.Matrix4().lookAt(end,aim,camera.up));
    }
    function reset(){
        if(shop?.vendor){shop.vendor.look=null;shop.vendor.speaking=false;}
        if(mode)lock(false);
        document.body.classList.remove('market-open');
        mode='';shop=null;panel.hidden=badge.hidden=true;left=0;
    }
    function close(){
        if(!mode||returning)return;
        panel.hidden=true;
        if(mode==='map'){reset();return;}
        returning=true;
    }
    function drive(dt){
        if(mode!=='shop')return;
        clock=T.MathUtils.clamp(clock+(returning?-1:1)*(reduce.matches?1:dt/.56),0,1);
        const k=clock*clock*(3-2*clock);
        camera.position.lerpVectors(start,end,k);
        camera.quaternion.slerpQuaternions(original,turn,k);
        if(returning&&clock===0)reset();
        else if(!returning&&clock===1&&panel.hidden)render();
    }
    function move(step){focus(choices().indexOf(document.activeElement)+step);}
    function keys(e){
        if(!mode)return;
        e.preventDefault();e.stopImmediatePropagation();
        if(e.code==='Escape'||e.code==='KeyM'){if(!e.repeat)close();return;}
        if(panel.hidden)return;
        if(['ArrowDown','ArrowRight','KeyS','Tab'].includes(e.code))move(e.shiftKey?-1:1);
        if(['ArrowUp','ArrowLeft','KeyW'].includes(e.code))move(-1);
        if(['Enter','Space'].includes(e.code)&&!e.repeat&&panel.contains(document.activeElement))document.activeElement.click();
    }
    function pad(p){
        if(p.just.b||p.just.back)close();
        else if(!panel.hidden){
            if(p.menuY||p.menuX)move(Math.sign(p.menuY||p.menuX));
            else if(p.just.a&&panel.contains(document.activeElement))document.activeElement.click();
        }
    }
    function street(dt){
        if(!s.welcome){notice=word('gained',12);left=4;}
        trade.discover(cat);left-=dt;
        if(range(cat,shade)<4)discovered=true;
        caches.forEach((c,i)=>{cacheMeshes[i].visible=available(c);});
        badge.hidden=false;
        const label=left>0?notice:mapKey()+'  '+word('map')+'   ·   ♛ '+s.tokens;
        if(badge.textContent!==label)badge.textContent=label;
    }
    function interact(){
        if(mode)return true;
        const c=chest();
        if(c){
            notice=word('gained',trade.dig(c.id,cat));left=3;gameSfx.tutorialSound('success');return true;
        }
        const p=counter();
        if(!p)return false;
        open(p);return true;
    }
    badge.onclick=()=>open(null);
    return {street,interact,keys,pad,reset,drive,map:()=>open(null),get active(){return !!mode;},
        prompt:()=>chest()?word('dig'):counter()?word(counter().id):''};
}
