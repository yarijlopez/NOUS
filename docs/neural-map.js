// Static graph topology, animated and projected from object space on each frame.
(() => {
  const TAU = Math.PI * 2;
  const agentOffset = 224;
  const localTurnSeconds = 60;
  const sphereHoldMs = 4000;
  const returnStartMs = fusionDurationMs + sphereHoldMs;
  const cycleEndMs = returnStartMs + fusionDurationMs;
  function nodeMix(progress, delay) {
    const t = Math.max(0, Math.min(1, (progress - delay) / .48));
    return t*t*(3-2*t);
  }
  const amber = [255, 164, 107], blue = [89, 201, 255], silver = [215, 227, 255];
  const rgba = (color, alpha) => 'rgba(' + color.join(',') + ',' + alpha + ')';
  let seed = 73189;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  const groups = [
    ['Claude Code','Desarrolla su propuesta con los nodos de contexto, diseño y revisión.',amber,-1],
    ['Codex','Desarrolla su propuesta con los nodos de implementación, pruebas y validación.',blue,1]
  ];
  const roles = [
    [['Contexto','Reúne el contexto de la tarea.'],['Arquitectura','Organiza las decisiones de diseño.'],['Revisión','Contrasta las decisiones con los requisitos.'],['Planificación','Ordena los pasos de trabajo.'],['Análisis','Descompone la solicitud.'],['Propuesta','Prepara una respuesta para el flujo.']],
    [['Implementación','Representa los cambios propuestos.'],['Pruebas','Agrupa las comprobaciones de la propuesta.'],['Validación','Verifica los criterios de la tarea.'],['Dependencias','Relaciona los componentes afectados.'],['Ejecución','Modela los pasos de implementación.'],['Resultado','Reúne los hallazgos de Codex.']]
  ];
  const points = [], edges = [], titles = [], roots = [], hubLists = [[],[]];
  function point(group,x,y,z,kind,title='',info='') {
    const p={group,x,y,z,kind,title,info,phase:random()*TAU,r:kind==='root'?4.3:kind==='hub'?2.7:.75+random()*1.25,index:points.length};
    points.push(p);
    if (title) titles.push(p);
    return p;
  }
  function edge(a,b,strength=1) {edges.push({a,b,strength,seed:random(),phase:random()});}
  // Each hub owns a local neighborhood. The parent and cross links remain stable when the map moves.
  groups.forEach(([name,info,,side],g) => {
    const root=point(g,0,0,0,'root',name,info);
    roots.push(root);
    const anchors=[[-82,-52,16],[18,-67,-33],[107,-18,24],[71,58,-16],[-31,69,20],[-109,29,-36]];
    anchors.forEach(([ax,ay,az],h) => {
      const hub=point(g,ax*side,ay*(g===0?1:-1),az,'hub',...roles[g][h]);
      hubLists[g].push(hub);edge(root,hub,1.65);
      const cluster=[hub];
      for(let i=0;i<24;i++) {
        const t=random()*TAU, v=random()*2-1, q=Math.sqrt(1-v*v);
        const radial=Math.cbrt(random()), rx=80+13*Math.sin(h*2);
        const p=point(g,hub.x+Math.cos(t)*q*radial*rx,hub.y+Math.sin(t)*q*radial*48,hub.z+v*radial*73,'node');
        p.parentHub=hub;
        const close=cluster.map(other=>({other,d:(other.x-p.x)**2+(other.y-p.y)**2+(other.z-p.z)**2})).sort((a,b)=>a.d-b.d);
        edge(p,close[0].other,1.1);
        if(i>1)edge(p,close[1].other,.72);
        if(i%3===0)edge(p,hub,.84);
        cluster.push(p);
      }
    });
    hubLists[g].forEach((p,i)=>edge(p,hubLists[g][(i+1)%6],1.1));
  });
  // Distribute both identities throughout the same volume. Stable destinations keep
  // a selected node, its connections and its path continuous through the morph.
  const fusedEdges = [];
  const layers = [0, 0];
  const layerSizes = [0, 0];
  const agentSize = points.length / 2;
  for (const p of points) {
    const localIndex = p.index % agentSize;
    p.layer = localIndex % 5 >= 3 ? 1 : 0;
    layerSizes[p.layer]++;
  }
  // Alternating the input identities prevents either one from owning a hemisphere.
  for (let i = 0; i < agentSize; i++) {
    for (const p of [points[i], points[i + agentSize]]) {
      const slot = layers[p.layer]++;
      const latitude = 1 - 2 * (slot + .5) / layerSizes[p.layer];
      const azimuth = slot * 2.399963229728653 + p.layer * .7;
      const horizontal = Math.sqrt(1 - latitude * latitude);
      const cos = Math.cos(azimuth), sin = Math.sin(azimuth);
      const radius = p.layer ? 55 + 80 * (.5 + .5*Math.sin(p.phase)) : 164 + 5*Math.sin(p.phase);
      // One blue and one amber node enter per wave, gradually filling the volume.
      p.entryDelay = .52 * ((i*53) % agentSize) / (agentSize-1);
      p.anchor = [radius * horizontal * cos, radius * latitude, radius * horizontal * sin];
      // Orthonormal tangents describe an actual circle in this node's local plane.
      p.tangent = [-sin, 0, cos];
      p.bitangent = [latitude * cos, -horizontal, latitude * sin];
      p.orbitSize = (p.kind === 'hub' ? 13 : 21) + 12 * random();
      const direction = Math.sin(p.phase) < 0 ? -1 : 1;
      p.orbitRate = direction * TAU / (8 + 6 * random());
    }
  }
  const linked = new Set();
  for (const p of points) {
    const nearest = points.filter(q => q !== p).map(q => ({
      q, distance: (p.anchor[0]-q.anchor[0])**2 + (p.anchor[1]-q.anchor[1])**2 + (p.anchor[2]-q.anchor[2])**2
    })).sort((a,b) => a.distance-b.distance);
    const neighbors = nearest.slice(0,4).map(n => n.q);
    neighbors.push(nearest.find(n => n.q.group !== p.group).q);
    if (p.layer) neighbors.push(nearest.find(n => !n.q.layer).q);
    for (const q of neighbors) {
      const key = Math.min(p.index,q.index) * points.length + Math.max(p.index,q.index);
      if (!linked.has(key)) {
        linked.add(key);
        fusedEdges.push({a:p, b:q, phase:p.phase+q.phase});
      }
    }
  }
  const core={index:points.length,kind:'core',title:'Núcleo compartido',info:'En Fusión reúne las señales de ambos agentes en una propuesta compartida.',group:2,x:0,y:0,z:0};
  titles.push(core);
  const shared=[];
  for(let i=0;i<72;i++) {
    const y=1-2*(i+.5)/72,r=Math.sqrt(1-y*y),a=i*2.399963;
    shared.push([Math.cos(a)*r,y,Math.sin(a)*r]);
  }
  const shellEdges=[];
  shared.forEach((a,i)=>shared.forEach((b,j)=>{if(i<j && a.reduce((d,n,k)=>d+(n-b[k])**2,0)<.26)shellEdges.push([i,j]);}));
  const dust=Array.from({length:105},()=>[random(),random(),random()]);
  const view={yaw:0,pitch:-.075,zoom:1,paused:false,clock:0,orbitClock:0,fusion:0,cycleMs:0,cycleRun:null,choice:null};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs={
    pause:'<path d="M8 6v12m8-12v12" stroke-width="3"/>',play:'<path d="m8 5 11 7-11 7z"/>',
    plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',
    reset:'<path d="M4 10a8 8 0 1 1 1 7M4 5v5h5"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const svg=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+glyphs[n]+'</svg>';
  function glow(ctx,x,y,r,color,intensity) {
    const gr=ctx.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,rgba(color,intensity));gr.addColorStop(.33,rgba(color,intensity*.42));gr.addColorStop(1,rgba(color,0));
    ctx.fillStyle=gr;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);}
  class NeuralMap extends HTMLElement {
    connectedCallback() {
      this.innerHTML='<canvas tabindex="0" aria-label="Grafo tridimensional de Claude Code y Codex. Arrastra para girar. Usa las flechas para girar, Tab para recorrer los controles y la tecla N para explorar los nodos."></canvas><div class="graph-tools"></div><div class="map-inspect" role="status" hidden><div><strong></strong><small></small></div><button type="button" aria-label="Cerrar detalle">'+svg('close')+'</button></div>';
      this.canvas=this.querySelector('canvas');this.ctx=this.canvas.getContext('2d');
      this.inspect=this.querySelector('.map-inspect');
      this.events=new AbortController();
      const opt={signal:this.events.signal};
      this.tools=this.querySelector('.graph-tools');
      for(const [k,label] of [['minus','Alejar'],['plus','Acercar'],['reset','Restablecer vista'],['pause','Pausar movimiento']]){
        const b=document.createElement('button');b.type='button';b.dataset.control=k;b.title=label;b.setAttribute('aria-label',label);b.innerHTML=svg(k);this.tools.append(b);
      }
      this.tools.addEventListener('click',e=>{
        const k=e.target.closest('button')?.dataset.control;if(!k)return;
        if(k==='pause')view.paused=!view.paused;
        if(k==='plus'||k==='minus')view.zoom=Math.max(.72,Math.min(1.85,view.zoom*(k==='plus'?1.18:1/1.18)));
        if(k==='reset'){Object.assign(view,{yaw:0,pitch:-.075,zoom:1,choice:null});this.setChoice(null);}
        this.syncButtons();this.paint();this.schedule();
      },opt);
      this.inspect.querySelector('button').addEventListener('click',()=>this.setChoice(null),opt);
      this.canvas.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,moved:false};
        this.canvas.setPointerCapture(e.pointerId);
      },opt);
      this.canvas.addEventListener('pointermove',e=>{
        const d=this.drag;if(!d||d.id!==e.pointerId)return;
        const dx=e.clientX-d.x,dy=e.clientY-d.y;
        if(Math.hypot(dx,dy)>4)d.moved=true;
        if(d.moved){view.yaw=d.yaw+dx*.008;view.pitch=Math.max(-1.15,Math.min(1.15,d.pitch+dy*.006));this.paint();}
      },opt);
      this.canvas.addEventListener('pointerup',e=>{
        if(!this.drag||this.drag.id!==e.pointerId)return;
        if(!this.drag.moved){
          const rect=this.canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
          const hits=this.labels.filter(l=>x>=l.x&&x<=l.x+l.w&&y>=l.y&&y<=l.y+l.h);
          const near=[...points,core].map(p=>({p,d:Math.hypot(p.sx-x,p.sy-y)})).sort((a,b)=>a.d-b.d)[0];
          const nearest=near.p.parentHub||near.p;
          this.setChoice(hits.at(-1)?.p||(near.d<13?nearest:null));
        }
        this.drag=null;
      },opt);
      this.canvas.addEventListener('lostpointercapture',()=>{this.drag=null},opt);
      this.canvas.addEventListener('keydown',e=>{
        if(e.key==='Escape'){this.setChoice(null);return;}
        if(e.key.toLowerCase()==='n'){this.setChoice(titles[(titles.indexOf(view.choice)+1)%titles.length]);return;}
        if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
        e.preventDefault();
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')view.yaw+=e.key==='ArrowLeft'?-.13:.13;
        else view.pitch=Math.max(-1.15,Math.min(1.15,view.pitch+(e.key==='ArrowUp'?-.11:.11)));
        this.paint();
      },opt);
      this.visible=true;
      this.resize=new ResizeObserver(()=>this.resizeCanvas());this.resize.observe(this);
      this.intersection=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;this.schedule()});this.intersection.observe(this);
      document.addEventListener('visibilitychange',()=>this.schedule(),opt);
      reduced.addEventListener('change',()=>this.refresh(),opt);
      this.refresh();this.resizeCanvas();this.setChoice(view.choice);
    }
    disconnectedCallback(){cancelAnimationFrame(this.request);this.events.abort();this.resize.disconnect();this.intersection.disconnect();}
    syncButtons(){
      const b=this.tools.querySelector('[data-control=pause]');
      b.hidden=reduced.matches||!state.settings.animations;
      b.title=view.paused?'Reanudar movimiento':'Pausar movimiento';b.setAttribute('aria-label',b.title);b.innerHTML=svg(view.paused?'play':'pause');
    }
    setChoice(p){
      view.choice=p;this.inspect.hidden=!p;
      if(p){this.inspect.querySelector('strong').textContent=p.title;this.inspect.querySelector('small').textContent=p.info;}
      this.paint();
    }
    refresh(){
      this.info=neuralStatus();
      const {mode, runId, stage, running, status}=this.info;
      const showCycle=mode==='fusion' && (running ? stage>=2 : status==='done'||status==='approval');
      const cycleRun=showCycle ? runId : null;
      if(view.cycleRun!==cycleRun){
        view.cycleRun=cycleRun;
        view.cycleMs=cycleRun ? view.fusion*fusionDurationMs : 0;
      }
      this.syncButtons();
      if(reduced.matches||!state.settings.animations){
        view.fusion=showCycle && running ? 1 : 0;
        view.cycleMs=showCycle ? (running ? fusionDurationMs : cycleEndMs) : 0;
      }
      this.paint();
      this.schedule();
    }
    advanceCycle(dt){
      if(!view.cycleRun){
        view.fusion=Math.max(0,view.fusion-dt*.9);
        return;
      }
      // Keep the visual clock across approval, rerenders and pauses. Reversing the
      // same nodeMix progress restores each dot's own colored edges and destination.
      view.cycleMs=Math.min(cycleEndMs,view.cycleMs+dt*1000);
      view.fusion=Math.min(1,view.cycleMs/fusionDurationMs,(cycleEndMs-view.cycleMs)/fusionDurationMs);
    }
    still(){return view.paused||reduced.matches||!state.settings.animations;}
    resizeCanvas(){
      const r=this.getBoundingClientRect();if(!r.width||!r.height)return;
      this.w=r.width;this.h=r.height;
      const dpr=Math.min(3,Math.max(1.5,window.devicePixelRatio||1));
      this.canvas.width=Math.round(r.width*dpr);this.canvas.height=Math.round(r.height*dpr);
      this.ctx.setTransform(this.canvas.width/r.width,0,0,this.canvas.height/r.height,0,0);this.paint();
    }
    schedule(){
      cancelAnimationFrame(this.request);
      if(!this.visible||document.hidden||this.still())return;
      let last=0;
      const frame=now=>{
        if(now-last>31){
          const dt=last?(now-last)/1000:0;
          last=now;view.clock+=dt;
          this.advanceCycle(dt);
          view.orbitClock+=dt*(1-.65*view.fusion);
          this.paint();
        }
        this.request=requestAnimationFrame(frame);
      };this.request=requestAnimationFrame(frame);
    }
    project(x,y,z){
      const X=x*this.cy+z*this.sy, Z=z*this.cy-x*this.sy, Y=y*this.cp-Z*this.sp, depth=Z*this.cp+y*this.sp;
      const f=1030/(1030-depth);
      return [this.w*.5+X*this.scaleX*f,this.h*.48+Y*this.scaleY*f,depth,f];
    }
    paint(){
      if(!this.w||!this.info)return;
      const c=this.ctx,w=this.w,h=this.h,T=view.clock,i=this.info;
      const F=view.fusion*view.fusion*(3-2*view.fusion);
      c.clearRect(0,0,w,h);this.labels=[];
      const yaw=view.yaw, pitch=view.pitch;
      this.cy=Math.cos(yaw);this.sy=Math.sin(yaw);this.cp=Math.cos(pitch);this.sp=Math.sin(pitch);
      const sphereScale=Math.min(h/404,w/412);
      this.scaleX=((1-F)*w/940+F*sphereScale)*view.zoom;
      this.scaleY=((1-F)*Math.min(h/432,Math.max(.65,w/670))+F*sphereScale)*view.zoom;
      const unit=Math.min(this.scaleX,this.scaleY),radius=Math.max(.68,Math.min(1.25,Math.sqrt(unit)));
      const activity=groups.map((_,g)=>{
        const name=g?'codex':'claude';
        if(!i.agents.includes(name))return (i.mode==='auto' && !i.agents.length) ? .55 : .24;
        if(i.running&&i.mode==='review'&&i.stage>0)return i.agents[i.stage===1?0:1]===name?1:.44;
        return 1;
      });
      for(const [x,y,p] of dust){c.fillStyle=rgba(silver,.13+p*.25);c.fillRect(x*w,y*h,p>.86?1.5:1,p>.86?1.5:1);}
      const spin = T * TAU / localTurnSeconds;
      const cosSpin = Math.cos(spin), sinSpin = Math.sin(spin);
      for(const p of points){
        const side=groups[p.group][3];
        // Rotate the node offsets first, then translate to the agent's fixed center.
        const localX=p.x*cosSpin+p.z*sinSpin;
        const localZ=p.z*cosSpin-p.x*sinSpin;
        const phase=view.orbitClock*p.orbitRate+p.phase;
        const radius=p.kind==='root'?0:p.orbitSize;
        const u=radius*Math.cos(phase), v=radius*Math.sin(phase);
        const mix=nodeMix(view.fusion,p.entryDelay);
        p.mix=mix;
        const arc=Math.sin(Math.PI*mix);
        const baseX=(1-mix)*(side*agentOffset+localX)+mix*p.anchor[0];
        const baseY=(1-mix)*p.y+mix*p.anchor[1]+arc*32*Math.sin(p.phase);
        const baseZ=(1-mix)*localZ+mix*p.anchor[2]+arc*42*Math.cos(p.phase);
        [p.sx,p.sy,p.depth,p.f]=this.project(
          baseX+u*p.tangent[0]+v*p.bitangent[0],
          baseY+u*p.tangent[1]+v*p.bitangent[1],
          baseZ+u*p.tangent[2]+v*p.bitangent[2]
        );
        // Sample the same local orbit a moment earlier for a short directional trail.
        if(p.kind==='node' && p.r>1.4){
          const previousPhase=phase-.38*p.orbitRate*(1-.65*view.fusion);
          const prevU=radius*Math.cos(previousPhase), prevV=radius*Math.sin(previousPhase);
          [p.tailX,p.tailY]=this.project(
            baseX+prevU*p.tangent[0]+prevV*p.bitangent[0],
            baseY+prevU*p.tangent[1]+prevV*p.bitangent[1],
            baseZ+prevU*p.tangent[2]+prevV*p.bitangent[2]
          );
        }
      }
      [core.sx,core.sy]=this.project(0,0,0);
      for(let g=0;g<2;g++){
        const root=roots[g],col=groups[g][2];
        glow(c,root.sx,root.sy,Math.min(w*.25,h*.70),col,.12*activity[g]);
        for(const hub of hubLists[g])glow(c,hub.sx,hub.sy,33*radius,col,.11*activity[g]);
      }
      const centralRadius=Math.min(26,Math.max(12,w*.023))*(.9+.21*F)*view.zoom;
      this.guides(c,core.sx,core.sy,centralRadius);
      // Light travels along graph edges, with nearer edges receiving more contrast.
      if(F<.999)for(const e of edges){
        const {a,b}=e;
        const originalWeight=1-Math.max(a.mix,b.mix);
        if(originalWeight<.01)continue;
        const color=groups[a.group][2], depth=Math.max(.48,Math.min(1.22,1+(a.depth+b.depth)/550));
        const hi=view.choice&&(a===view.choice||b===view.choice||a.parentHub===view.choice||b.parentHub===view.choice);
        c.strokeStyle=rgba(color,Math.min(.95,(hi?.91:(.22+e.seed*.28)*e.strength)*depth*activity[a.group]*originalWeight));
        c.lineWidth=(hi?1.5:(.42+e.seed*.44)*e.strength)*radius;
        c.beginPath();c.moveTo(a.sx,a.sy);c.lineTo(b.sx,b.sy);c.stroke();
        if(e.seed>.85&&activity[a.group]>.5){
          const u=(T*(i.running?.46:.16)+e.phase)%1;
          c.fillStyle=rgba(color,.65*originalWeight);circle(c,a.sx+(b.sx-a.sx)*u,a.sy+(b.sy-a.sy)*u,1.18*radius);c.fill();
        }
      }
      if(F<.99)this.bridges(c,T,F,activity);
      if(F>.001)this.fusedMesh(c,T);
      const drawOrder=F>.01?points.slice().sort((a,b)=>a.depth-b.depth):points;
      for(const p of drawOrder){
        const col=groups[p.group][2],alpha=Math.max(.30,Math.min(1,.78+p.depth/220))*activity[p.group];
        const pulse=p.kind==='node'?1.16+.12*Math.sin(T*1.5+p.phase):1;
        const r=Math.max(.75,p.r*radius*p.f)*pulse*(1+F*.28);
        if(p.tailX!==undefined){
          const trail=c.createLinearGradient(p.tailX,p.tailY,p.sx,p.sy);
          trail.addColorStop(0,rgba(col,0));trail.addColorStop(1,rgba(col,.67*alpha));
          c.beginPath();c.moveTo(p.tailX,p.tailY);c.lineTo(p.sx,p.sy);
          c.strokeStyle=trail;c.lineWidth=r*1.12;c.stroke();
        }
        if(p.kind!=='node'||p.r>1.82){glow(c,p.sx,p.sy,r*(p.kind==='node'?3.6:4.5),col,alpha*.46);}
        circle(c,p.sx,p.sy,r);c.fillStyle=rgba(col,alpha);c.fill();
        if(p.kind!=='node'||(p.r>1.78&&p.depth>4)){circle(c,p.sx,p.sy,r*.5);c.fillStyle=rgba([248,252,255],alpha);c.fill();}
      }
      this.center(c,centralRadius);
      this.annotate(c,w);
    }
    guides(c,x,y,r){
      c.strokeStyle='rgba(148,203,230,.105)';c.lineWidth=.65;
      for(const k of [1.8,2.15,3.1]){circle(c,x,y,r*k);c.stroke();}
      for(let j=0;j<48;j++){const a=j*TAU/48,b=r*2.18,d=b+(j%4===0?4:1.6);c.beginPath();c.moveTo(x+Math.cos(a)*b,y+Math.sin(a)*b);c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);c.stroke();}
    }
    bridges(c,t,f,activity){
      const i=this.info,center=core;
      for(let g=0;g<2;g++){
        const col=groups[g][2],side=Math.max(-1,Math.min(1,(roots[g].sx-center.sx)/40));
        const active=activity[g]>.55&&i.status!=='stopped';
        // Comparing keeps both subnetworks independent. Fusion opens additional paths to the same hub.
        if(i.mode==='compare'||!active)continue;
        const strength=i.mode==='fusion'?(.12+f*.70)*(1-f):i.running?.43:.15;
        for(let j=0;j<8;j++){
          const a=j%4===0?roots[g]:hubLists[g][j%6], lane=(j-3.5)*(this.w<550?3:5);
          const destX=center.sx+side*(4+j%3), destY=center.sy+lane*.45;
          const dx=destX-a.sx,p1x=a.sx+dx*.38,p1y=a.sy+lane*1.65,p2x=a.sx+dx*.69,p2y=destY-lane*.7;
          c.beginPath();c.moveTo(a.sx,a.sy);c.bezierCurveTo(p1x,p1y,p2x,p2y,destX,destY);
          c.lineWidth=j%3===0?1.15:.65;c.strokeStyle=rgba(col,strength*(.50+.38*(j%3)/2));c.stroke();
          if(i.running||f>.5){
            let u=(t*(i.running?.54:.22)+j*.173)%1;
            if(i.mode==='review'&&i.stage>=2&&i.agents[1]===(g?'codex':'claude'))u=1-u;
            const v=1-u,x=v*v*v*a.sx+3*v*v*u*p1x+3*v*u*u*p2x+u*u*u*destX,y=v*v*v*a.sy+3*v*v*u*p1y+3*v*u*u*p2y+u*u*u*destY;
            circle(c,x,y,1.45);c.fillStyle=rgba(col,.87*(1-f));c.fill();glow(c,x,y,5,col,.55*(1-f));
          }
        }
      }
    }
    fusedMesh(c,time){
      for(const {a,b,phase} of fusedEdges){
        const mix=Math.min(a.mix,b.mix);
        if(mix<.01)continue;
        const near=Math.max(.16,Math.min(1, .58+(a.depth+b.depth)/570));
        const bright=view.choice && [a,b].some(p=>p===view.choice||p.parentHub===view.choice);
        const opacity=mix*(bright?.95:.19+.57*near);
        const ac=groups[a.group][2],bc=groups[b.group][2];
        c.lineWidth=bright?1.6:.45+.50*near;
        let color=rgba(ac,opacity);
        if(a.group!==b.group){
          color=c.createLinearGradient(a.sx,a.sy,b.sx,b.sy);
          color.addColorStop(0,rgba(ac,opacity));color.addColorStop(1,rgba(bc,opacity));
        }
        c.strokeStyle=color;c.beginPath();c.moveTo(a.sx,a.sy);c.lineTo(b.sx,b.sy);c.stroke();
        if(a.group!==b.group && phase>9.9){
          const t=(time*.14+phase)%1;
          circle(c,a.sx+(b.sx-a.sx)*t,a.sy+(b.sy-a.sy)*t,.9+near*.4);
          c.fillStyle=rgba(silver,mix*near);c.fill();
        }
      }
    }
    center(c,r){
      const x=core.sx,y=core.sy,angle=view.yaw;
      glow(c,x,y,3*r,silver,.12+.09*view.fusion);
      const mesh=shared.map(([a,b,d])=>{
        const A=a*Math.cos(angle)+d*Math.sin(angle),D=d*Math.cos(angle)-a*Math.sin(angle);
        return [x+A*r,y+(b*.91-D*.41)*r,D*.91+b*.41];
      });
      for(const [a,b] of shellEdges){const p=mesh[a],q=mesh[b];c.strokeStyle=rgba(silver,.12+(p[2]+q[2]+2)*.12);c.lineWidth=.65;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.stroke();}
      mesh.forEach(([a,b,d])=>{circle(c,a,b,.65+(d+1)*.4);c.fillStyle=rgba(silver,.45+(d+1)*.25);c.fill();});
      for(let n=0;n<3;n++){const a=n*TAU/3;c.beginPath();c.arc(x,y,r*1.31,a,a+.62);c.lineWidth=1.25;c.strokeStyle=rgba(silver,.55);c.stroke();}
      glow(c,x,y,r*.58,silver,.7);circle(c,x,y,2.4);c.fillStyle='#f7fcff';c.fill();
    }
    annotate(c,w){
      const merged=this.info.mode==='fusion'&&view.fusion>=.995;
      const separating=view.cycleMs>returnStartMs && view.cycleMs<cycleEndMs;
      const coreTitle=separating?'SEPARANDO REDES':merged?'RED FUSIONADA':'POLYCORE';
      const primary=merged?[core]:[roots[0],roots[1],core];
      for(const p of primary){
        const center=p===core,col=center?silver:groups[p.group][2],name=center?coreTitle:p.title;
        c.font=center?'600 11px Consolas, monospace':'600 '+(w<520?12:14)+'px system-ui, sans-serif';
        const width=c.measureText(name).width+18,height=center?18:23;
        let left=Math.max(3,Math.min(w-width-3,p.sx-width/2));
        const top=Math.max(3,Math.min(this.h-height-4,p.sy+(center?Math.max(23,Math.min(45,w*.045))*view.zoom:12)));
        if(center&&this.labels.some(b=>left<b.x+b.w+3&&left+width>b.x-3&&top<b.y+b.h+3&&top+height>b.y-3)){
          left=Math.min(w-width-3,Math.max(...this.labels.map(b=>b.x+b.w))+7);
        }
        c.fillStyle='rgba(9,19,31,.90)';c.strokeStyle=rgba(col,.40);c.lineWidth=.7;
        c.beginPath();c.roundRect(left,top,width,height,5);c.fill();c.stroke();
        c.textBaseline='middle';c.textAlign='center';c.fillStyle=rgba(col,.99);c.fillText(name,left+width/2,top+height/2+.5);
        this.labels.push({x:left,y:top,w:width,h:height,p});
      }
      const others=w>640&&!merged?[hubLists[0][0],hubLists[0][1],hubLists[1][1],hubLists[1][2]]:[];
      if(view.choice&&!primary.includes(view.choice))others.unshift(view.choice);
      for(const p of new Set(others)){
        c.font='11px Consolas, monospace';const width=c.measureText(p.title).width+8;
        const left=p.sx-width/2,top=p.sy-19;
        if(left<2||left+width>w||top<0||this.labels.some(b=>left<b.x+b.w+3&&left+width>b.x-3&&top<b.y+b.h+3&&top+15>b.y-3))continue;
        c.fillStyle='rgba(8,17,28,.80)';c.fillRect(left,top,width,15);c.fillStyle=rgba(groups[p.group][2],.90);c.textAlign='center';c.textBaseline='middle';c.fillText(p.title,p.sx,top+8);
        this.labels.push({x:left,y:top,w:width,h:15,p});
      }
      if(view.choice){const p=view.choice;circle(c,p.sx,p.sy,p===core?28:8);c.strokeStyle='#f4faff';c.lineWidth=1;c.stroke();}
    }
  }
  customElements.define('neural-map',NeuralMap);
})();
