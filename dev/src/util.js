'use strict';
/* ============ utilitaires ============ */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=(p='i')=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const debounce=(f,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
const nf=new Intl.NumberFormat('fr-FR');
const fmt=n=>nf.format(Math.round(n||0));
const pct=(a,b)=>b?Math.round(a/b*100):0;
const pad2=n=>String(n).padStart(2,'0');
const dayKey=(d=new Date())=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
const parseDay=s=>{if(!s)return null;const[y,m,d]=s.split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const JOURS=['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'];
const fdate=s=>{const d=parseDay(s);return d?d.getDate()+' '+MOIS[d.getMonth()]+' '+d.getFullYear():''};
const fdateShort=s=>{const d=parseDay(s);return d?d.getDate()+' '+MOIS[d.getMonth()].slice(0,4)+(MOIS[d.getMonth()].length>4?'.':'')+' '+String(d.getFullYear()).slice(2):''};
const ftime=t=>{const d=new Date(t);return d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+' à '+d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})};
const ago=t=>{const s=(Date.now()-t)/1000;if(s<60)return'à l’instant';if(s<3600)return'il y a '+Math.floor(s/60)+' min';if(s<86400)return'il y a '+Math.floor(s/3600)+' h';return ftime(t)};
const plural=(n,s,p)=>fmt(n)+' '+(Math.abs(n)>1?(p||s+'s'):s);
const COLORS=['#e8385a','#3567d6','#11897a','#f2b632','#8e44ad','#d97726','#2c9cc4','#c2185b','#5c8a2e','#6d4c41','#455a64','#ff7a59'];
/* texte lisible sur une couleur libre (pastille de personnage, événement) : clair ou foncé selon la luminance */
const lumiHex=h=>{const m=/^#?([0-9a-f]{6})/i.exec(h||'');if(!m)return 0;const c=[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const surCouleur=h=>{const l=lumiHex(h);return 1.05/(l+.05)>=(l+.05)/.058?'#fff':'#221a26'};
const fondTexte=c=>'background:'+c+';color:'+surCouleur(c);
/* badges de catégorie de relecture (système de design v2) : symbole + libellé */
const BADGES={ortho:['✕','Orthographe et grammaire'],verif:['?','À vérifier'],variante:['Æ','Orthographe ancienne ou variante'],typo:['¶','Typographie'],repet:['▲','Répétitions'],style:['◆','Style'],vocab:['●','Vocabulaire'],rythme:['≈','Phrases et rythme'],dialog:['—','Dialogues'],coher:['⇄','Cohérence'],voix:['« »','Voix des personnages']};
const badge=(k,l)=>'<span class="bdg b-'+k+'"><i aria-hidden="true">'+BADGES[k][0]+'</i><span class="l">'+esc(l||BADGES[k][1])+'</span></span>';
/* état vide : icône, titre, phrase, action éventuelle ; ok = bonne nouvelle, en vert */
const vide=(i,t,x,a,ok)=>'<div class="empty'+(ok?' ok':'')+'">'+ic(i||'info')+'<b>'+t+'</b>'+(x?'<span>'+x+'</span>':'')+(a||'')+'</div>';
const initials=n=>(n||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
const download=(name,data,type='application/octet-stream')=>{const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
const safeName=s=>(s||'livre').normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim()||'livre';
const readFile=(f,as='text')=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;as==='url'?r.readAsDataURL(f):as==='buf'?r.readAsArrayBuffer(f):r.readAsText(f)});
const pickFile=(accept)=>new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=()=>res(i.files[0]||null);i.click()});
const shrinkImage=(dataUrl,max=480)=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.85))};im.onerror=()=>res(dataUrl);im.src=dataUrl});

/* ============ icônes ============ */
const IP={trois:'M5 12h.01M12 12h.01M19 12h.01',shield:'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z',back:'M19 12H5M11 6l-6 6 6 6',info:'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5v.5',
 book:'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
 board:'M3 4h7v7H3zM14 4h7v4h-7zM14 12h7v8h-7zM3 15h7v5H3z',
 users:'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 web:'M5 6a2 2 0 1 0 0 .01M19 6a2 2 0 1 0 0 .01M12 19a2 2 0 1 0 0 .01M6.5 7.5l4.5 9.5M17.5 7.5L13 17M7 6h10',
 globe:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
 cal:'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',
 heart:'M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z',
 scan:'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5',
 chart:'M4 20V10M10 20V4M16 20v-7M22 20H2',
 note:'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h6',
 out:'M12 3v12M7 10l5 5 5-5M4 17v3h16v-3',
 cog:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
 plus:'M12 5v14M5 12h14',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
 dots:'M12 6h.01M12 12h.01M12 18h.01',chev:'M6 9l6 6 6-6',x:'M6 6l12 12M18 6L6 18',
 focus:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',timer:'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M9 2h6',
 bold:'M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z',ital:'M10 4h8M6 20h8M14 4l-4 16',
 sep:'M5 12h.01M12 12h.01M19 12h.01',center:'M4 6h16M7 12h10M5 18h14',quote:'M7 7h4v4H7zM7 11c0 3-1 5-3 6M15 7h4v4h-4zM15 11c0 3-1 5-3 6',
 undo:'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',redo:'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
 panelL:'M4 4h16v16H4zM9 4v16',panelR:'M4 4h16v16H4zM15 4v16',
 trash:'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',copy:'M9 9h11v11H9zM5 15H4V4h11v1',
 edit:'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',save:'M5 3h11l3 3v15H5zM8 3v5h7M8 21v-7h8v7',
 history:'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',check:'M5 12l5 5L20 7',
 play:'M7 4l13 8-13 8z',pause:'M7 4h3v16H7zM14 4h3v16h-3z',stop:'M6 6h12v12H6z',
 folder:'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
 up:'M12 19V5M5 12l7-7 7 7',down:'M12 5v14M5 12l7 7 7-7',cloud:'M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',wand:'M15 4V2M15 10V8M11 6H9M21 6h-2M18 3l-1 1M18 9l-1-1M3 21l12-12',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
 split:'M12 3v18M3 7h6M3 12h6M3 17h6M15 7h6M15 12h6M15 17h6',
 img:'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
 ball:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3c-2 3-2 6 0 9s2 6 0 9M3.5 9c3 1 6 1 8.5 3s5.5 2 8.5 3M4 16c2.5-2 5-3 8-4s5.5-3 7.5-6',
 link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
 sun:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
 pin:'M12 17v5M5 17h14l-2-4V5h1V3H6v2h1v8z',
 home:'M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5',comment:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',speak:'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',guide:'M5 4h10l4 4v12H5zM9 13l2 2 4-4',menu:'M4 6h16M4 12h16M4 18h16',side:'M4 4h16v16H4zM9 4v16M6 8h1M6 11h1',flag:'M5 21V4M5 4h11l-2 4 2 4H5',send:'M4 12l16-8-6 16-3-7z',spark:'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',layers:'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',target:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',filter:'M3 5h18l-7 9v5l-4 2v-7z',
};
const ic=(n,c='i')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IP[n]||''}"/></svg>`;

/* ============ toasts, modales, menus ============ */
function toast(msg,action,fn,ms=3800){const box=$('#toasts');while(box.children.length>2)box.firstChild.remove();const t=document.createElement('div');t.className='toast';t.innerHTML=`<span>${esc(msg)}</span>`;if(action){const b=document.createElement('button');b.textContent=action;b.onclick=()=>{fn();t.remove()};t.appendChild(b)}$('#toasts').appendChild(t);setTimeout(()=>t.remove(),ms)}
function modal(html,{cls='',onOpen,onClose}={}){
  const ov=document.createElement('div');ov.className='ov';ov.innerHTML=`<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const close=()=>{ov.remove();document.removeEventListener('keydown',kd,true);onClose&&onClose()};
  const kd=e=>{if(e.key==='Escape'){e.stopPropagation();close()}};
  document.addEventListener('keydown',kd,true);
  ov.addEventListener('mousedown',e=>{if(e.target===ov)close()});
  document.body.appendChild(ov);
  $$('[data-close]',ov).forEach(b=>b.onclick=close);
  const m=$('.modal',ov);onOpen&&onOpen(m,close);
  const f=$('input,textarea,select',m);f&&setTimeout(()=>f.focus(),30);
  return{el:m,close};
}
function ask(title,text,{ok='Confirmer',danger=false}={}){return new Promise(res=>{let done=false;const m=modal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn ${danger?'pri':'dark'}" id="ok">${esc(ok)}</button></div>`,{onClose:()=>{if(!done)res(false)}});$('#ok',m.el).onclick=()=>{done=true;res(true);m.close()}})}
function prompt2(title,value='',{label='',ok='Valider',multiline=false}={}){return new Promise(res=>{let done=false;const m=modal(`<h2>${esc(title)}</h2><label class="f">${esc(label)}${multiline?`<textarea class="in" id="pv" rows="4">${esc(value)}</textarea>`:`<input class="in" id="pv" value="${esc(value)}">`}</label><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn dark" id="ok">${esc(ok)}</button></div>`,{onClose:()=>{if(!done)res(null)}});const i=$('#pv',m.el);const go=()=>{done=true;res(i.value.trim());m.close()};$('#ok',m.el).onclick=go;if(!multiline)i.onkeydown=e=>{if(e.key==='Enter')go()};setTimeout(()=>i.select(),40)})}
function menu(x,y,items){
  $$('.menu').forEach(m=>m.remove());
  const m=document.createElement('div');m.className='menu';
  m.innerHTML=items.map((it,i)=>it==='-'?'<hr>':`<button data-i="${i}" class="${it.danger?'dng':''}">${it.icon?ic(it.icon,'i s'):''}${esc(it.label)}</button>`).join('');
  document.body.appendChild(m);
  const r=m.getBoundingClientRect();m.style.left=Math.min(x,innerWidth-r.width-8)+'px';m.style.top=Math.min(y,innerHeight-r.height-8)+'px';
  m.onclick=e=>{const b=e.target.closest('button');if(!b)return;m.remove();items[+b.dataset.i].fn()};
  setTimeout(()=>document.addEventListener('mousedown',function h(e){if(!m.contains(e.target)){m.remove();document.removeEventListener('mousedown',h)}}),0);
}
const tipEl=()=>$('#tip');
function showTip(x,y,html){const t=tipEl();t.innerHTML=html;t.className='';t.style.left=t.style.top='0px';/* mesurée à gauche : à son ancienne place, près du bord droit, elle serait écrasée */const r=t.getBoundingClientRect();t.style.left=clamp(x+12,8,innerWidth-r.width-8)+'px';t.style.top=(y+18+r.height>innerHeight?y-r.height-10:y+18)+'px'}
function hideTip(){tipEl().classList.add('hidden')}

/* ============ graphiques SVG ============ */
function lineChart(svg,series,{labels=[],max=10,min=0,onClick,bands}={}){
  const draw=()=>{
    const W=svg.clientWidth||600,H=svg.clientHeight||260,L=32,R=12,T=14,B=26;
    const n=Math.max(1,...series.map(s=>s.data.length));
    const x=i=>L+(n===1?(W-L-R)/2:i*(W-L-R)/(n-1)),y=v=>T+(1-(v-min)/(max-min))*(H-T-B);
    let o='';
    if(bands)bands.forEach(b=>{const x1=x(b.from),x2=x(b.to);o+=`<rect x="${x1}" y="${T}" width="${Math.max(0,x2-x1)}" height="${H-T-B}" fill="${b.color}" opacity=".08"/><text x="${x1+4}" y="${T+11}" style="fill:${b.color};font-weight:700">${esc(b.label)}</text>`});
    for(let v=min;v<=max;v+=(max-min)/5){o+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".1"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${Math.round(v)}</text>`}
    const step=Math.ceil(n/Math.max(1,Math.floor((W-L-R)/46)));
    labels.forEach((l,i)=>{if(i%step===0)o+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${esc(l)}</text>`});
    series.forEach(s=>{
      const pts=s.data.map((v,i)=>v==null?null:[x(i),y(v)]);
      let d='',pen=false;pts.forEach(p=>{if(!p){pen=false;return}d+=(pen?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);pen=true});
      if(s.dash)o+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-dasharray="5 5" opacity=".7"/>`;
      else{o+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>`;
        pts.forEach((p,i)=>{if(p)o+=`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${s.color}" data-i="${i}" style="cursor:pointer"><title>${esc((labels[i]||'')+' · '+s.name+' : '+s.data[i])}</title></circle>`})}
    });
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=o;
  };
  draw();
  if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
  if(onClick)svg.onclick=e=>{const c=e.target.closest('circle');if(c)onClick(+c.dataset.i)};
}
function hbars(rows,{color='var(--progression)',fmtv=fmt,max}={}){const m=max||Math.max(1,...rows.map(r=>r.v));return`<div class="hbars">${rows.map(r=>`<div class="r"${r.attr||''}><span class="t" title="${esc(r.l)}">${esc(r.l)}</span><div class="bar"><i style="width:${Math.max(.5,r.v/m*100)}%;background:${r.c||color}"></i></div><span class="v">${fmtv(r.v)}</span></div>`).join('')}</div>`}

/* ============ dynamisme ============ */
function countUp(root=document){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;$$('[data-count]',root).forEach(el=>{const to=+el.dataset.count,suf=el.dataset.suf||'';if(!isFinite(to)||to===0)return;const t0=performance.now(),d=650;const step=t=>{const k=Math.min(1,(t-t0)/d),v=to*(1-Math.pow(1-k,3));el.textContent=(Number.isInteger(to)?fmt(v):v.toFixed(1).replace('.',','))+suf;if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
function confetti(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const c=document.createElement('canvas');c.id='confetti';c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);const x=c.getContext('2d');const cols=['#d6456a','#c98a12','#1a8a7a','#3b6fd4','#8a4fb0'];const ps=Array.from({length:120},()=>({x:innerWidth/2+(Math.random()-.5)*200,y:innerHeight*.35,vx:(Math.random()-.5)*12,vy:-Math.random()*11-4,r:Math.random()*6+3,c:cols[Math.random()*5|0],a:Math.random()*6}));let f=0;const tick=()=>{x.clearRect(0,0,c.width,c.height);ps.forEach(p=>{p.vy+=.32;p.x+=p.vx;p.y+=p.vy;p.vx*=.99;p.a+=.15;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);x.restore()});if(++f<130)requestAnimationFrame(tick);else c.remove()};tick()}
