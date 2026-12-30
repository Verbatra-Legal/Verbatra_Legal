/* ============================================================
   VERBATRA — Motion system (Theme B)
   Requires (load before this file, via CDN):
     gsap.min.js, ScrollTrigger.min.js
   Safe to include on every page. Every effect is feature-guarded.
   ============================================================ */
(function(){
  var hasGSAP = window.gsap;
  if(hasGSAP && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  var clamp=function(v,a,b){return Math.max(a,Math.min(b,v));};
  var touch = matchMedia('(hover:none)').matches;

  /* ---- inject chrome (cursor, grain, progress, mesh) ---- */
  function el(cls,html){var d=document.createElement('div');d.className=cls;if(html)d.innerHTML=html;document.body.appendChild(d);return d;}
  if(!document.querySelector('.vb-prog')) el('vb-prog');
  if(!document.querySelector('.vb-grain')) el('vb-grain');
  if(!document.querySelector('.vb-mesh')) el('vb-mesh','<i class="g1"></i><i class="g2"></i><i class="g3"></i>');
  var cur,dot,trails=[];
  /* the cursor is drawn only where verbatra-theme.css styles it (the homepage) */
  if(!touch && getComputedStyle(document.querySelector('.vb-prog')).position==='fixed'){
    cur=el('vb-cur'); dot=el('vb-dot');
    for(var i=0;i<3;i++) trails.push(el('vb-trail'));
  }

  /* ---- scrolling is the browser's own ----
     Do NOT add Lenis or any other scroll library back. With html{scroll-behavior:smooth} on the pages it froze the mouse
     wheel: the page did not move until the wheel stopped (Arnav, 31 Dec 2026). Guarded by _qa/qc_scroll.py. */

  /* ---- cursor + trail ---- */
  if(cur){
    var mx=innerWidth/2,my=innerHeight/2,cx=mx,cy=my,tp=trails.map(function(){return{x:mx,y:my};});
    var idle=true;
    addEventListener('mousemove',function(e){mx=e.clientX;my=e.clientY;if(idle){idle=false;requestAnimationFrame(loop);}dot.style.transform='translate('+mx+'px,'+my+'px) translate(-50%,-50%)';});
    function loop(){
      cx+=(mx-cx)*.18;cy+=(my-cy)*.18;cur.style.transform='translate('+cx+'px,'+cy+'px) translate(-50%,-50%)';
      var px=mx,py=my;
      tp.forEach(function(p,i){p.x+=(px-p.x)*(.3-i*.06);p.y+=(py-p.y)*(.3-i*.06);
        trails[i].style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%)';trails[i].style.opacity=.4-i*.1;px=p.x;py=p.y;});
      if(Math.abs(mx-cx)+Math.abs(my-cy)+Math.abs(mx-px)+Math.abs(my-py)<.5) idle=true; else requestAnimationFrame(loop); // rest when the mouse rests
    }
    document.querySelectorAll('a,button,.card,.tchip,.course,.mag').forEach(function(x){
      x.addEventListener('mouseenter',function(){cur.classList.add('big');});
      x.addEventListener('mouseleave',function(){cur.classList.remove('big');});
    });
  }

  /* ---- magnetic ---- */
  if(!touch) document.querySelectorAll('.mag').forEach(function(b){
    b.addEventListener('mousemove',function(e){var r=b.getBoundingClientRect();
      b.style.transform='translate('+(e.clientX-r.left-r.width/2)*.3+'px,'+(e.clientY-r.top-r.height/2)*.4+'px)';});
    b.addEventListener('mouseleave',function(){b.style.transform='';});
  });

  /* ---- card glow + tilt ---- */
  document.querySelectorAll('.card').forEach(function(c){
    c.addEventListener('mousemove',function(e){var r=c.getBoundingClientRect();
      c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px');});
  });
  if(!touch) document.querySelectorAll('.tilt').forEach(function(c){
    c.addEventListener('mousemove',function(e){var r=c.getBoundingClientRect();
      var rx=((e.clientY-r.top)/r.height-.5)*-9, ry=((e.clientX-r.left)/r.width-.5)*9;
      c.style.transform='perspective(900px) rotateX('+rx+'deg) rotateY('+ry+'deg) translateY(-6px)';});
    c.addEventListener('mouseleave',function(){c.style.transform='';});
  });

  /* ---- hero doc depth parallax ---- */
  var visual=document.querySelector('.visual');
  if(visual && !touch){
    var depthEls=[].slice.call(document.querySelectorAll('[data-depth]'));
    visual.addEventListener('mousemove',function(e){var r=visual.getBoundingClientRect();
      var dx=(e.clientX-r.left-r.width/2)/r.width, dy=(e.clientY-r.top-r.height/2)/r.height;
      depthEls.forEach(function(x){var d=+x.dataset.depth;x.style.transform='translate('+dx*d+'px,'+dy*d+'px)';});});
    visual.addEventListener('mouseleave',function(){depthEls.forEach(function(x){x.style.transform='';});});
  }

  /* ---- nav scroll state + progress ---- */
  var nav=document.querySelector('nav[role="navigation"]'),prog=document.querySelector('.vb-prog');
  function onScroll(y){y=(y==null)?(scrollY||document.documentElement.scrollTop):y;
    if(nav) nav.classList.toggle('vb-scrolled',y>30);
    if(prog) prog.style.width=(y/Math.max(1,document.documentElement.scrollHeight-innerHeight)*100)+'%';}
  var queued=false;
  addEventListener('scroll',function(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;onScroll();});},{passive:true});
  onScroll(0);

  /* ---- mesh mouse parallax ---- */
  var mesh=document.querySelector('.vb-mesh');
  if(mesh && !touch) addEventListener('mousemove',function(e){
    mesh.style.transform='translate('+(e.clientX/innerWidth-.5)*30+'px,'+(e.clientY/innerHeight-.5)*30+'px)';});

  /* ---- marquee (scroll-reactive) ---- */
  var track=document.getElementById('track');
  if(track){
    var mpos=0,half=track.scrollWidth/2,vel=0,lastY=scrollY;
    addEventListener('resize',function(){half=track.scrollWidth/2;});
    addEventListener('scroll',function(){vel=clamp(scrollY-lastY,-40,40);lastY=scrollY;},{passive:true});
    (function marq(){mpos-=(0.6+Math.abs(vel)*.15);if(-mpos>=half)mpos+=half;
      track.style.transform='translateX('+mpos+'px)';vel*=.9;requestAnimationFrame(marq);})();
  }

  /* ---- starfield ---- */
  var cv=document.getElementById('stars');
  if(cv){var ctx=cv.getContext('2d'),W,H,ps;
    function rs(){W=cv.width=cv.offsetWidth;H=cv.height=cv.offsetHeight;
      ps=Array.from({length:Math.min(70,Math.floor(W/14))},function(){return{x:Math.random()*W,y:Math.random()*H,
        r:Math.random()*1.6+.3,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,a:Math.random()*.5+.2};});}
    rs();addEventListener('resize',rs);
    (function draw(){ctx.clearRect(0,0,W,H);ps.forEach(function(p){p.x+=p.vx;p.y+=p.vy;
      if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);
      ctx.fillStyle='rgba(110,168,255,'+p.a+')';ctx.fill();});requestAnimationFrame(draw);})();
  }

  /* ---- scramble ---- */
  function scramble(node){var final=node.dataset.scramble,ch="ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&/<>".split(""),f=0,total=final.length*2;
    var t=setInterval(function(){f++;node.textContent=final.split("").map(function(c,i){
      if(c===" ")return" ";if(i<f/2)return final[i];return ch[Math.floor(Math.random()*ch.length)];}).join("");
      if(f>=total){clearInterval(t);node.textContent=final;}},28);}

  /* ---- chatbot typing ---- */
  function typeBot(){var node=document.getElementById('typed');if(!node)return;
    var txt=node.dataset.typed||node.textContent.trim();node.textContent='';
    var i=0;node.innerHTML='<span class="cb"></span>';
    var t=setInterval(function(){i++;node.innerHTML=txt.slice(0,i)+'<span class="cb"></span>';
      if(i>=txt.length){clearInterval(t);setTimeout(function(){node.innerHTML=txt;},600);}},22);}

  /* ---- reveals / masks / counts / scramble ---- */
  function build(){
    if(!hasGSAP){
      document.querySelectorAll('.reveal').forEach(function(e){e.style.opacity=1;e.style.transform='none';});
      document.querySelectorAll('.word i').forEach(function(e){e.style.transform='none';}); // homepage headline must show without GSAP
      document.querySelectorAll('.n[data-n]').forEach(function(n){n.textContent=n.dataset.n+(n.dataset.suf||'');});
      typeBot();return;
    }
    gsap.utils.toArray('.reveal').forEach(function(e){gsap.to(e,{opacity:1,y:0,duration:.9,ease:'power3.out',scrollTrigger:{trigger:e,start:'top 88%'}});});
    gsap.utils.toArray('.mask').forEach(function(e){gsap.set(e,{clipPath:'inset(0 0 110% 0)'});
      gsap.to(e,{clipPath:'inset(0 0 -10% 0)',duration:1,ease:'power3.out',scrollTrigger:{trigger:e,start:'top 86%'}});});
    document.querySelectorAll('.n[data-n]').forEach(function(n){var end=+n.dataset.n,suf=n.dataset.suf||'';
      ScrollTrigger.create({trigger:n,start:'top 92%',once:true,onEnter:function(){
        gsap.to({v:0},{v:end,duration:1.5,ease:'power2.out',onUpdate:function(){n.textContent=Math.round(this.targets()[0].v)+suf;}});}});});
    document.querySelectorAll('[data-parallax]').forEach(function(e){gsap.to(e,{y:+e.dataset.parallax,ease:'none',
      scrollTrigger:{trigger:e,start:'top bottom',end:'bottom top',scrub:true}});});
    document.querySelectorAll('[data-scramble]').forEach(function(e){
      ScrollTrigger.create({trigger:e,start:'top 85%',once:true,onEnter:function(){scramble(e);}});});
    typeBot();
  }

  /* ---- intro / loader ---- */
  function intro(){
    document.body.classList.remove('vb-lock','nav-locked');
    var loader=document.querySelector('.vb-loader');
    if(!hasGSAP){ if(loader) loader.style.display='none'; build(); return; }
    var tl=gsap.timeline();
    if(loader){
      tl.to('.vb-loader .bar',{width:'100%',duration:.8,ease:'power2.inOut'})
        .to('.vb-loader',{yPercent:-100,duration:.7,ease:'power4.inOut'},'+=.1')
        .set('.vb-loader',{display:'none'});
    }
    if(nav) tl.from(nav,{y:-40,opacity:0,duration:.6,ease:'power3.out'},loader?'-=.3':0);
    if(document.querySelector('.word i'))
      tl.to('.word i',{y:0,duration:.85,stagger:.055,ease:'power4.out'},'-=.3');
    if(document.querySelector('.hsub'))
      tl.from('.hsub',{y:24,opacity:0,duration:.7,stagger:.12,ease:'power3.out'},'-=.45');
    if(visual) tl.from(visual,{y:30,opacity:0,scale:.96,duration:.9,ease:'power3.out'},'-=.75');
    tl.add(build);
  }

  if(document.querySelector('.vb-loader')) document.body.classList.add('vb-lock');
  addEventListener('load',function(){setTimeout(intro,200);});
})();

/* ---- desktop "On this page" rail for course modules and blog posts (27 Dec 2026) ----
   Wraps the article's own content in .vb-prose (layout-neutral on phones) and adds a sticky
   rail with the article's h2 sections. The rail is shown only on screens 1100px+ (verbatra-skin.css). */
(function(){
  try{
    var art=document.querySelector('article.module-reading')||document.querySelector('.article-body')||document.querySelector('section.body');
    if(!art||art.querySelector('.vb-rail')) return;
    var hs=[].slice.call(art.querySelectorAll('h2')).filter(function(h){return !/^sources\b/i.test(h.textContent.trim());});
    if(hs.length<2) return;
    var prose=document.createElement('div'); prose.className='vb-prose';
    while(art.firstChild) prose.appendChild(art.firstChild);
    art.appendChild(prose);
    var rail=document.createElement('aside'); rail.className='vb-rail'; rail.setAttribute('aria-label','On this page');
    var k=document.createElement('p'); k.className='vr-k'; k.textContent='On this page'; rail.appendChild(k);
    var ol=document.createElement('ol'); var links=[];
    hs.forEach(function(h,i){
      if(!h.id) h.id='sec-'+(i+1)+'-'+h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48);
      h.style.scrollMarginTop='96px';
      var li=document.createElement('li'), a=document.createElement('a');
      a.href='#'+h.id; a.textContent=h.textContent.trim(); li.appendChild(a); ol.appendChild(li); links.push(a);
      a.addEventListener('click',function(e){e.preventDefault(); h.scrollIntoView({behavior:'smooth',block:'start'}); try{history.replaceState(null,'','#'+h.id);}catch(_){} });
    });
    rail.appendChild(ol);
    var foot=document.createElement('div'); foot.className='vr-foot';
    var mod=document.querySelector('article.module-reading > .vb-prose > span'); // "Module N of 6 - Course"
    if(art.classList.contains('module-reading')){
      var mm=mod&&mod.textContent.match(/Module\s+\d+\s+of\s+\d+/i);
      if(mm){var m=document.createElement('span'); m.className='vr-meta'; m.textContent=mm[0]; foot.appendChild(m);}
      var nx=document.getElementById('nextBtn');
      if(nx&&nx.getAttribute('href')){var b=document.createElement('a'); b.className='vr-next'; b.href=nx.getAttribute('href');
        var lab=nx.querySelector('.label'); b.textContent='Next: '+(lab?lab.textContent.replace(/^\s*Next\s*/i,'').trim():'continue'); foot.appendChild(b);}
      var crumbs=document.querySelectorAll('.crumb a, .crumb-standalone a'); var back=crumbs.length?crumbs[crumbs.length-1]:null;
      if(back){var c=document.createElement('a'); c.className='vr-back'; c.href=back.getAttribute('href'); c.textContent='\u2190 Course overview'; foot.appendChild(c);}
    } else {
      var t=document.createElement('a'); t.className='vr-back'; t.href='#top'; t.textContent='\u2191 Back to top';
      t.addEventListener('click',function(e){e.preventDefault(); window.scrollTo({top:0,behavior:'smooth'});}); foot.appendChild(t);
    }
    if(foot.childNodes.length) rail.appendChild(foot);
    art.appendChild(rail); art.classList.add('vb-has-rail');
    if('IntersectionObserver' in window){
      var vis={};
      var io=new IntersectionObserver(function(es){
        es.forEach(function(e){vis[e.target.id]=e.isIntersecting;});
        var cur=null; for(var i=0;i<hs.length;i++){ if(hs[i].getBoundingClientRect().top<160) cur=i; }
        links.forEach(function(a,i){a.classList.toggle('on',i===(cur===null?0:cur));});
      },{rootMargin:'-80px 0px -60% 0px',threshold:[0,1]});
      hs.forEach(function(h){io.observe(h);});
      addEventListener('scroll',function(){var cur=0; for(var i=0;i<hs.length;i++){ if(hs[i].getBoundingClientRect().top<160) cur=i; } links.forEach(function(a,i){a.classList.toggle('on',i===cur);});},{passive:true});
    }
  }catch(e){}
})();
