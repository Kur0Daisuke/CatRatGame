import * as T from 'three';
import {CatVfx} from '../systems/catVfx.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {entry} from './heistRules.js';

// Rehearse patrols without running the detection or mission clock.
const offstage={x:100,z:100};
export function heistDirector(room,player,camera,subtitle){
    const {game,scene}=room;
    const fx=new CatVfx(scene);
    const cat=player.container;
    let introSpeaker=null;
    const help=document.createElement('aside');
    help.className='heist-help';help.hidden=true;
    document.body.append(help);
    const skip=document.createElement('button');
    skip.className='heist-skip';skip.hidden=true;
    document.body.append(skip);
    let mode='',time=0,landed=false,result=null;
    const from=new T.Vector3(),aim=new T.Vector3(),eye=new T.Vector3();
    function home(){
        cat.position.set(entry.x,0,entry.z);
        cat.visible=true;
        player.headingYaw=Math.PI;
        cat.rotation.set(0,Math.PI,0);
    }
    function clear(){
        if(mode)home();
        room.restoreCover();
        mode='';result=null;
        document.body.classList.remove('heist-film');
        subtitle.textContent='';
        skip.hidden=help.hidden=true;
        fx.update(2);
    }
    function finishIntro(){
        if(mode!=='intro')return;
        clear();
        help.hidden=false;
    }
    skip.onclick=finishIntro;
    function intro(){
        clear();
        mode='intro';time=0;landed=false;introSpeaker=null;
        help.style.opacity='1';
        help.innerHTML='<b>'+t('heist.how')+'</b><span>'+t('heist.guide')+'</span>'+
            ['dumb','scout','pouncer'].map(kind=>'<p><strong>'+t('heist.'+kind)+'</strong> '+t('heist.'+kind+'Tip')+'</p>').join('');
        skip.textContent=t('heist.skip');
        skip.hidden=false;
        cat.visible=false;
        document.body.classList.add('heist-film');
    }
    function escape(outcome){
        landed=false;result=outcome;time=0;mode='escape';
        help.hidden=true;
        from.copy(cat.position);
        fx.spawnYardSmoke(from);
        gameSfx.heistSound('whistle');
    }
    function frame(dt,renderer,done){
        if(!mode){
            if(!help.hidden){
                help.hidden=game.elapsed>=12;
                if(game.elapsed>11)help.style.opacity=String(Math.max(0,12-game.elapsed));
            }
            return false;
        }
        time+=dt;
        if(mode==='intro'){
            if(time>=9){finishIntro();return false;}
            if(dt)for(const guard of game.guards)game.patrol(guard,dt,offstage,false);
            if(time<4){
                const second=time>=2;
                const g=second?game.guards.find(g=>g.scout):game.guards[2];
                if(dt && introSpeaker!==g){
                    introSpeaker=g;
                    gameSfx.playRatSqueak();
                }
                const side=g.x>0?-1:1;
                aim.set(g.x,.27,g.z);
                eye.set(g.x+side*(1.35-.24*(time%2)),1.64,g.z+1.45);
                subtitle.textContent=t(second?'heist.reply':'heist.seal');
            }else if(time<6.7){
                const cheese=game.cheeses[Math.min(2,Math.floor((time-4)/.9))];
                aim.set(cheese.x,.2,cheese.z);
                eye.set(cheese.x-Math.sign(cheese.x)*.94,2.05,cheese.z+1.2);
                subtitle.textContent=t('heist.count');
            }else{
                const drop=Math.min(1,(time-6.7)/.72);
                cat.visible=true;
                cat.rotation.y=Math.PI*T.MathUtils.smoothstep(time,7.94,8.94);
                cat.position.y=3.5*(1-drop*drop);
                if(drop>=1&&!landed){
                    landed=true;fx.spawnYardSmoke(cat.position);
                    gameSfx.heistSound('land');
                }
                const pull=T.MathUtils.smoothstep(time,7.95,9);
                aim.set(0,.25+cat.position.y*.4,entry.z-1.95*pull);
                eye.set(1.25*(1-pull),1.1+cat.position.y*.66+pull*9.6,7.54+2.36*pull);
                subtitle.textContent=t('heist.cheeseTime');
            }
        }else{
            if(time>=1.35){
                const end=result;
                clear();
                if(end){done(end,game);return true;}
                return false;
            }
            const u=T.MathUtils.smoothstep(time,.25,.99);
            if(time>.21&&!landed)cat.visible=false;
            if(time>=.87&&!landed){
                landed=true;home();fx.spawnYardSmoke(cat.position);
            }
            aim.copy(from).lerp(new T.Vector3(entry.x,.2,entry.z),u);
            eye.copy(aim);eye.y=4.7+Math.sin(u*Math.PI)*4;eye.z+=2.25;
        }
        fx.update(dt);
        room.animateShot(dt,cat.position,null,0);
        room.film(eye,aim);
        camera.position.copy(eye);camera.lookAt(aim);renderer.render(scene,camera);
        return true;
    }
    return {intro,escape,frame,clear,finishIntro,get active(){return !!mode;}};
}
