import test from 'node:test';
import assert from 'node:assert/strict';
import {CHAPTERS,allReels,bookmark,cinemaKey,programme} from '../src/game/storyReels.js';
import {readFileSync} from 'node:fs';
import en from '../src/i18n/story-en.js';
import ja from '../src/i18n/story-ja.js';
import my from '../src/i18n/story-my.js';

const full={chapter:4,reunited:true};
test('The cinema shows the whole story, in order and every film once',()=>{
    const list=allReels(programme(full)),ids=list.map(r=>r.id);assert.equal(new Set(ids).size,ids.length);assert.equal(ids[0],'portal');assert.equal(ids.at(-1),'credits');
    const before=(a,b)=>assert.ok(ids.indexOf(a)>=0&&ids.indexOf(a)<ids.indexOf(b),a+' before '+b);before('wanted','gate');before('truth','evening');before('nana','archive');before('archive','cages');before('cages','home');
    // Every film of the night on the lawn is in it.
    const shown=list.filter(r=>r.stage==='kingdom').map(r=>r.play);const films=['collectorFilm','finaleFilm','invasionFilm'].flatMap(f=>[...readFileSync(new URL('../src/game/'+f+'.js',import.meta.url),'utf8').matchAll(/^ {4}(\w+):\[\['/gm)].map(m=>m[1]));assert.ok(films.length>=12,films.join());for(const id of films)assert.ok(shown.includes(id),id);
});
test('A cat only sees the visits of the ship that it remembers',()=>{
    const none=allReels(programme({chapter:0}));assert.ok(!none.some(r=>r.stage==='ufo'));assert.ok(none.length>20);assert.equal(allReels(programme({chapter:1})).filter(r=>r.stage==='ufo').length,1);assert.equal(allReels(programme(full)).filter(r=>r.stage==='ufo').length,6);assert.equal(allReels(programme()).length,none.length);
});
test('The bookmark stays between two visits, and a strange one is not followed',()=>{
    const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},list=allReels(programme(full)),mark=bookmark(storage,list);assert.equal(mark.id,null);mark.set('truth');assert.equal(bookmark(storage,list).id,'truth');mark.set(null);assert.equal(store.has(cinemaKey),false);store.set(cinemaKey,'nonsense');assert.equal(bookmark(storage,list).id,null);assert.equal(bookmark(null,list).id,null);
});
test('Every film has a name and a page in every language',()=>{
    for(const text of [en,ja,my]){assert.deepEqual(Object.keys(text),Object.keys(en));for(const c of CHAPTERS){assert.ok(text['story.ch.'+c.id]);for(const r of c.reels){assert.ok(text['story.'+r.id],r.id);assert.equal(text['story.'+r.id+'.text'].split('|').length,2,r.id);}}}
    for(const id of ['cinema','open','start','resume','leave','play','next','back','again','yard','end'])assert.ok(en['story.'+id]&&!CHAPTERS.some(c=>c.reels.some(r=>r.id===id)),id);
    for(const k of Object.keys(en))if(!/resume/.test(k))assert.notEqual(en[k],my[k],k);
});
