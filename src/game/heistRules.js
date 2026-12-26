export const tiers = [
// seconds, guards, speed, time to spot, strikes
    [180,3,1.0,1.2,4], [150,4,1.10,1.12,4]
];
export function heistClockText(seconds){
    const left=Math.max(0,Math.ceil(seconds));
    return Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
}
export const dist = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const entry={x:0,z:6.55};
export function heistMarks(result,bank){
    return result==='won' ? (bank===4?1000:500) : 0;
}
export const vault={x:0,z:-6.4};
export function obstacle(x,z,w,d,yaw=0){
    return {x,z,hx:w/2,hz:d/2,c:Math.cos(yaw),s:Math.sin(yaw)};
}

// Work in the crate's local axes, including rotated cargo along the cellar wall.
export function pushOut(pos,boxes,r=.32){
    for(let pass=0;pass<3;pass++){
        let moved=false;
        for(const b of boxes){
            if(b.open)continue;
            const dx=pos.x-b.x,dz=pos.z-b.z;
            const x=dx*b.c-dz*b.s,z=dx*b.s+dz*b.c;
            const a=b.hx+r-Math.abs(x),h=b.hz+r-Math.abs(z);
            if(a<=1e-7||h<=1e-7)continue;
            const u=a<h?(x<0?-a:a):0,v=a<h?0:(z<0?-h:h);
            pos.x+=u*b.c+v*b.s;
            pos.z+=v*b.c-u*b.s;
            moved=true;
        }
        if(!moved)break;
    }
}

// Slab intersection shared by the searchlight mesh and actual detection.
export function rayRange(pos,dx,dz,limit,boxes,margin=0){
    for(const b of boxes){
        if(b.open)continue;
        const x=pos.x-b.x,z=pos.z-b.z;
        const u=x*b.c-z*b.s,v=x*b.s+z*b.c;
        const a=dx*b.c-dz*b.s||1e-10,h=dx*b.s+dz*b.c||1e-10;
        const x1=(-b.hx-margin-u)/a,x2=(b.hx+margin-u)/a;
        const z1=(-b.hz-margin-v)/h,z2=(b.hz+margin-v)/h;
        const near=Math.max(0,Math.min(x1,x2),Math.min(z1,z2));
        if(near<limit && near<Math.min(Math.max(x1,x2),Math.max(z1,z2)))limit=near;
    }
    return limit;
}
export function clear(a,b,boxes,margin=0){
    const d=dist(a,b);
    return d<.001||rayRange(a,(b.x-a.x)/d,(b.z-a.z)/d,d,boxes,margin)>=d;
}
export function layout(random=Math.random){
    const boxes=[];
    function add(type,x,z,w,d){
        const box={...obstacle(x,z,w,d),type};
        boxes.push(box);
        return box;
    }
    for(const side of [-1,1]){
        add('wall',side*9.18,0,.36,16.6);
        add('wall',0,side*8.18,18,.36);
        // Independently turn the four aisles, leaving the central vault route clear.
        const front=random()<.5,back=random()<.5;
        add('shelf',side*(front?5.7:4.6),front?1.8:2.65,front?3.35:.85,front ? .85:3.35);
        add('shelf',side*(back?5.7:4.6),back?-3.85:-2.95,back?3.75:.85,back ? .85:3.75);
        add('shelf',side*1.96,-6.05,.42,3.9);
        add('shelf',side*1.42,-4.14,1.42,.3);
        const stack=random()<.5;
        const outer=random()<.5;
        for(const [x,z] of [[2,4.65],stack?[2,3.7]:[2.95,4.65],[2,1.45],[2,-1.45],
            [7,-1.7],outer?[7.95,-1.7]:[7,-2.65],[random()<.5?4.6:5.3,-6.75],[random()<.5?7:5.8,5.8]]){
            add('crate',side*x,z,.95,.95);
        }
    }
    add('gate',0,-4.14,1.44,.24);
    add('shutter',0,1.45,3.1,.3).open=true;
    return boxes;
}

// Build a small visibility graph only when the shutters change.
export function navigation(boxes){
    const nodes=[];
    for(const b of boxes){
        if(b.open||b.type==='wall')continue;
        for(const i of [-1,1])for(const j of [-1,1]){
            const p={x:b.x+i*(b.hx+.36),z:b.z+j*(b.hz+.36)};
            const check={...p};
            pushOut(check,boxes,.31);
            if(dist(p,check)<.001)nodes.push(p);
        }
    }
    const costs=nodes.map(a=>nodes.map(b=>clear(a,b,boxes,.24)?dist(a,b):Infinity));
    for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++)
        costs[i][j]=Math.min(costs[i][j],costs[i][k]+costs[k][j]);
    return (from,to)=>{
        if(clear(from,to,boxes,.24))return to;
        const ends=nodes.map(p=>clear(p,to,boxes,.24)?dist(p,to):Infinity);
        let best=Infinity,step=to;
        nodes.forEach((p,i)=>{
            const d=dist(from,p);
            if(d<.08||!clear(from,p,boxes,.24))return;
            for(let j=0;j<nodes.length;j++){
                const cost=d+costs[i][j]+ends[j];
                if(cost<best){best=cost;step=p;}
            }
        });
        return step;
    };
}

export function heistProgress(previous,result,{bank,alarm,level}){
    const won=result==='won';
    const streak=won && alarm===0 ? Math.min(3,previous+1) : 0;
    const awards=[];
    if(bank>0)awards.push('cheese-runner');
    if(won)awards.push('getaway');
    if(won && bank===4)awards.push('gold-thief');
    if(won && level===1 && !alarm)awards.push('silent-paws');
    if(streak===3)awards.push('vault-ghost');
    return {streak,awards};
}
