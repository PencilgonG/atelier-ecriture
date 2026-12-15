/* ============ ZIP (écriture « stored » + lecture avec inflate natif) ============ */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
const te=new TextEncoder();
function makeZip(files){
  const parts=[],cd=[];let off=0;const d=new Date();
  const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  files.forEach(f=>{
    const name=te.encode(f.name),data=typeof f.data==='string'?te.encode(f.data):f.data,crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),name,data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
    cd.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length;
  });
  const cdSize=cd.reduce((a,b)=>a+b.length,0);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)]);
}
async function unzip(buf){
  const v=new DataView(buf),u8=new Uint8Array(buf);let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('zip invalide');
  const n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const out={};
  for(let i=0;i<n;i++){const meth=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));
    const lnl=v.getUint16(lo+26,true),lxl=v.getUint16(lo+28,true);const start=lo+30+lnl+lxl;const raw=u8.subarray(start,start+cs);
    out[name]={meth,raw};p+=46+nl+xl+cl}
  out._read=async name=>{const f=out[name];if(!f)return null;if(f.meth===0)return new TextDecoder().decode(f.raw);const ds=new DecompressionStream('deflate-raw');const s=new Blob([f.raw]).stream().pipeThrough(ds);return await new Response(s).text()};
  return out;
}

/* ============ modèle de livre ============ */
const xe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function htmlBlocks(html){
  _tpl.innerHTML=html||'';const out=[];
  const runs=(node,b=false,i=false,acc=[])=>{node.childNodes.forEach(n=>{if(n.nodeType===3){if(n.textContent)acc.push({t:n.textContent,b,i})}else if(n.nodeType===1){if(n.tagName==='SUP'&&n.classList.contains('fn')){acc.push({t:'',fn:n.dataset.f});return}if(n.tagName==='BR')acc.push({t:'\n',b,i});else runs(n,b||/^(B|STRONG)$/.test(n.tagName)||/bold|700/.test(n.style?.fontWeight||''),i||/^(I|EM)$/.test(n.tagName)||n.style?.fontStyle==='italic',acc)}});return acc};
  _tpl.content.childNodes.forEach(n=>{
    if(n.nodeType===3){if(n.textContent.trim())out.push({k:'p',r:[{t:n.textContent.trim()}]});return}
    if(n.nodeType!==1)return;
    if(n.tagName==='FIGURE'){const a=ASSETS.get(n.dataset.a);if(a)out.push({k:'img',a});return}
    const cl=n.className||'';const k=cl.includes('brk')?'brk':cl.includes('ctr')?'ctr':/^H\d/.test(n.tagName)?'h':n.tagName==='BLOCKQUOTE'?'q':'p';
    const r=runs(n);if(k!=='brk'&&!r.some(x=>x.t.trim()||x.fn))return;out.push({k,r});
  });
  return out;
}
const UNITS=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
const TENS=['','','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt'];
function enLettres(n){if(n<20)return UNITS[n];if(n>=100)return n===100?'cent':String(n);const t=Math.floor(n/10),u=n%10;if(t===7||t===9)return TENS[t]+(t===7&&u===1?'-et-':'-')+UNITS[10+u];if(u===0)return TENS[t]+(t===8?'s':'');if(u===1&&t!==8)return TENS[t]+'-et-un';return TENS[t]+'-'+UNITS[u]}
const roman=n=>{const m=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let s='';m.forEach(([v,r])=>{while(n>=v){s+=r;n-=v}});return s};
function bookModel(o){
  const chs=P.chapters.filter(c=>!o.only||o.only.includes(c.id));
  return chs.map((c,i)=>{
    const n=i+1;let num='';
    if(o.chapNum==='chapitre')num='Chapitre '+n;else if(o.chapNum==='lettres')num='Chapitre '+enLettres(n);else if(o.chapNum==='num')num=String(n);else if(o.chapNum==='roman')num=roman(n);
    const generic=/^\s*chapitre\s+[\divxlc]+\s*$/i.test(c.title||'');
    const title=o.chapTitles&&!generic?(c.title||''):'';
    const scenes=c.scenes.filter(s=>o.drafts||s.status!=='idee'||sceneWords(s)>0).map(s=>htmlBlocks(s.html));
    return{num,title,part:c.part||'',scenes:scenes.filter(b=>b.length)};
  });
}
function bookStats(){const w=totalWords();return{w,pages:Math.ceil(w/(P.settings.wpp||250)),signes:allScenes().reduce((a,x)=>a+sceneText(x.s).length,0)}}

/* ============ notes de bas de page ============ */
const FNT=()=>Object.assign({},...allScenes().map(x=>x.s.fns||{}));
let FN={list:[],txt:{}};const fnReset=()=>{FN={list:[],txt:FNT()}};
const fnNum=id=>{FN.list.push({id,t:FN.txt[id]||''});return FN.list.length};
/* ============ DOCX ============ */
function docxRun(r){if(r.fn){const n=fnNum(r.fn);return`<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="${n}"/></w:r>`}const t=xe(r.t).split('\n');let rp='';if(r.b)rp+='<w:b/>';if(r.i)rp+='<w:i/>';return t.map((x,j)=>(j?'<w:r><w:br/></w:r>':'')+`<w:r>${rp?'<w:rPr>'+rp+'</w:rPr>':''}<w:t xml:space="preserve">${x}</w:t></w:r>`).join('')}
const dP=(style,runs,extra='')=>`<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${(runs||[]).map(docxRun).join('')}</w:p>`;
const dT=(style,text,extra)=>dP(style,[{t:text}],extra);
function docxPackage(body,{mode='roman',title='',author='',header='',media=[],fns=[]}){
  const ms=mode==='manuscrit';
  const pg=ms?{w:11906,h:16838,m:1418}:mode==='a4'?{w:11906,h:16838,m:1418}:{w:8391,h:11906,m:1077};
  const font=ms?'Times New Roman':'Garamond',size=ms?24:23,line=ms?360:276,ind=ms?567:340;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="${line}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Corps"><w:name w:val="Corps du texte roman"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:widowControl/><w:ind w:firstLine="${ind}"/><w:jc w:val="${ms?'left':'both'}"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Corps"/><w:qFormat/><w:pPr><w:keepNext/><w:pageBreakBefore/><w:spacing w:before="${ms?0:2400}" w:after="${ms?480:720}"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="${ms?28:34}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="SousTitreChap"><w:name w:val="Titre de chapitre"/><w:basedOn w:val="Normal"/><w:next w:val="Corps"/><w:pPr><w:keepNext/><w:spacing w:after="${ms?480:720}"/><w:jc w:val="center"/></w:pPr><w:rPr><w:i/><w:sz w:val="${ms?24:28}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Partie"><w:name w:val="Partie"/><w:basedOn w:val="Normal"/><w:pPr><w:pageBreakBefore/><w:spacing w:before="4000"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:caps/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Separateur"><w:name w:val="Séparateur de scène"/><w:basedOn w:val="Normal"/><w:next w:val="Corps"/><w:pPr><w:spacing w:before="240" w:after="240"/><w:jc w:val="center"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Centre"><w:name w:val="Centré"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Citation"><w:name w:val="Citation"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720" w:right="720"/></w:pPr><w:rPr><w:i/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TitreLivre"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="3600" w:after="360"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="${ms?36:48}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Auteur"><w:name w:val="Auteur"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/><w:jc w:val="center"/></w:pPr><w:rPr><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Petit"><w:name w:val="Petit"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:color w:val="8A2040"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="FootnoteText"><w:name w:val="footnote text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40" w:line="240" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr><w:rPr><w:sz w:val="18"/></w:rPr></w:style><w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${pg.w-2*pg.m}"/></w:tabs><w:spacing w:after="60"/></w:pPr></w:style>
</w:styles>`;
  const footer=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const hdr=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(header)}</w:t></w:r></w:p></w:hdr>`;
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr>${header?'<w:headerReference w:type="default" r:id="rIdH"/>':''}<w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="${pg.w}" w:h="${pg.h}"/><w:pgMar w:top="${pg.m}" w:right="${pg.m}" w:bottom="${pg.m}" w:left="${pg.m}" w:header="567" w:footer="567" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>`;
  const now=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  const W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const fnx=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes ${W}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${fns.map((f,i)=>`<w:footnote w:id="${i+1}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> ${xe(f.t)}</w:t></w:r></w:p></w:footnote>`).join('')}</w:footnotes>`;
  return makeZip([
    {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...new Set(media.map(m=>m.ext))].map(x=>`<Default Extension="${x}" ContentType="${media.find(m=>m.ext===x).mime}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`},
    {name:'docProps/core.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(title)}</dc:title><dc:creator>${xe(author)}</dc:creator><dc:language>fr-FR</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`},
    {name:'word/_rels/document.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdN" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>${media.map(m=>`<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.name.replace('word/','')}"/>`).join('')}</Relationships>`},
    {name:'word/settings.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:defaultTabStop w:val="708"/><w:autoHyphenation/><w:lang w:val="fr-FR"/></w:settings>`},
    {name:'word/document.xml',data:doc},{name:'word/styles.xml',data:styles},{name:'word/footer1.xml',data:footer},{name:'word/header1.xml',data:hdr},{name:'word/footnotes.xml',data:fnx},...media.map(m=>({name:m.name,data:m.data})),
  ]);
}
function dataBytes(url){const m=url.match(/^data:(image\/[\w+.-]+);base64,(.*)$/);if(!m)return null;return{mime:m[1],ext:m[1]==='image/png'?'png':m[1]==='image/gif'?'gif':'jpg',bin:Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0))}}
function docxImg(a,media,maxTw){const d=dataBytes(a.data);if(!d)return'';const n=media.length+1,rid='rIdImg'+n;media.push({name:'word/media/img'+n+'.'+d.ext,data:d.bin,rid,ext:d.ext,mime:d.mime});
  const maxW=maxTw*635,maxH=maxW*1.1;let cx=a.w*9525,cy=a.h*9525;const k=Math.min(1,maxW/cx,maxH/cy);cx=Math.round(cx*k);cy=Math.round(cy*k);
  return`<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/><w:spacing w:before="240" w:after="${a.caption?60:240}"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Image ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="img${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`+(a.caption?dP('Centre',[{t:a.caption,i:true}],'<w:spacing w:after="240"/>'):'')}
const tocField=()=>`<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>Table des matières : ouvre le document dans Word et accepte la mise à jour des champs.</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
function exportDocx(o){
  fnReset();const B=bookModel(o),ms=o.mode==='manuscrit',st=bookStats();let body='';const media=[];const maxTw=ms||o.mode==='a4'?11906-2*1418:8391-2*1077;
  if(o.titlePage){
    if(ms){body+=dT('Petit',P.author||'Nom de l’auteur·e')+dT('Petit',o.contact||'Adresse e-mail · téléphone')+dT('TitreLivre',P.title)+(P.subtitle?dT('Auteur',P.subtitle):'')+dT('Auteur',P.genre?'Roman – '+P.genre:'Roman')+dT('Auteur','Environ '+fmt(st.w<1e4?Math.round(st.w/100)*100:Math.round(st.w/1000)*1000)+' mots · '+fmt(st.signes<1e5?Math.round(st.signes/1000)*1000:Math.round(st.signes/1e4)*1e4)+' signes (espaces comprises)')}
    else{body+=dT('TitreLivre',P.title)+(P.subtitle?dT('Auteur',P.subtitle,'<w:rPr><w:i/></w:rPr>'):'')+dT('Auteur',P.author||'')}
  }
  if(o.toc&&!ms)body+=`<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Sommaire</w:t></w:r></w:p>`+tocField();
  let lastPart='';
  B.forEach((c,ci)=>{
    if(c.part&&c.part!==lastPart){body+=dT('Partie',c.part);lastPart=c.part}
    const head=c.num||c.title||' ';
    body+=dT('Heading1',head,(ci===0&&!o.titlePage&&!o.toc)?'<w:pageBreakBefore w:val="false"/>':'');
    if(c.num&&c.title)body+=dT('SousTitreChap',c.title);
    c.scenes.forEach((bl,si)=>{
      if(si>0)body+=dT('Separateur',o.sep||'*');
      let first=true;
      bl.forEach(b=>{
        if(b.k==='brk'){body+=dT('Separateur',o.sep||'*');first=true;return}
        if(b.k==='img'){body+=docxImg(b.a,media,maxTw);first=true;return}
        const sty=b.k==='ctr'?'Centre':b.k==='q'?'Citation':b.k==='h'?'Heading3':'Corps';
        body+=dP(sty,b.r,first&&sty==='Corps'&&!ms&&o.noIndentFirst?'<w:ind w:firstLine="0"/>':'');first=false;
      });
    });
  });
  if(ms)body+=dT('Separateur','FIN');
  const hdr=ms?(P.author?P.author.split(' ').pop().toUpperCase()+' – ':'')+P.title:'';
  return docxPackage(body,{mode:o.mode,title:P.title,author:P.author,header:hdr,media,fns:FN.list});
}
/* ============ EPUB 3 ============ */
function xhtml(title,body){return`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="fr" lang="fr"><head><meta charset="UTF-8"/><title>${xe(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${body}</body></html>`}
const runsHtml=r=>r.map(x=>{if(x.fn){const n=fnNum(x.fn);return`<sup class="fnr"><a epub:type="noteref" href="#fn${n}" id="fr${n}">${n}</a></sup>`}let t=xe(x.t).replace(/\n/g,'<br/>');if(x.i)t='<em>'+t+'</em>';if(x.b)t='<strong>'+t+'</strong>';return t}).join('');
const fnBlock=(from)=>{const l=FN.list.slice(from);return l.length?`<aside class="notes" epub:type="footnotes"><hr/>${l.map((f,i)=>`<p class="fnt" id="fn${from+i+1}"><a href="#fr${from+i+1}">${from+i+1}.</a> ${xe(f.t)}</p>`).join('')}</aside>`:''};
function blocksHtml(bl,sep,imgSrc){let first=true;return bl.map(b=>{if(b.k==='brk'){first=true;return`<p class="sep">${xe(sep)}</p>`}if(b.k==='img'){first=true;const src=imgSrc?imgSrc(b.a):b.a.data;return`<figure class="fig"><img src="${src}" alt="${xe(b.a.caption||'')}"/>${b.a.caption?`<figcaption>${xe(b.a.caption)}</figcaption>`:''}</figure>`}const h=b.k==='ctr'?`<p class="ctr">${runsHtml(b.r)}</p>`:b.k==='q'?`<blockquote><p>${runsHtml(b.r)}</p></blockquote>`:b.k==='h'?`<h3>${runsHtml(b.r)}</h3>`:`<p${first?' class="first"':''}>${runsHtml(b.r)}</p>`;first=false;return h}).join('\n')}
async function exportEpub(o){
  fnReset();const B=bookModel(o),id='urn:uuid:'+(crypto.randomUUID?crypto.randomUUID():uid()),mod=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  const css=`sup.fnr{font-size:.7em;line-height:0}sup.fnr a{text-decoration:none}aside.notes{margin-top:2em;font-size:.85em}aside.notes p{text-indent:0}figure{margin:1.2em 0;text-align:center;page-break-inside:avoid}figure img{max-width:100%;max-height:90vh}figcaption{font-size:.85em;font-style:italic;margin-top:.4em}body{font-family:serif;line-height:1.5;margin:0 5%;hyphens:auto;-epub-hyphens:auto}p{margin:0;text-indent:1.4em;text-align:justify}p.first{text-indent:0}p.sep{text-align:center;text-indent:0;margin:1.2em 0}p.ctr{text-align:center;text-indent:0}h1{text-align:center;font-size:1.5em;margin:3em 0 .4em;page-break-before:always;break-before:page}h2.ct{text-align:center;font-style:italic;font-weight:normal;font-size:1.15em;margin:0 0 2.5em}.part{text-align:center;margin-top:35%;font-size:1.6em;text-transform:uppercase;letter-spacing:.1em}.title{text-align:center;margin-top:30%}.title h1{font-size:2em;margin:0 0 .3em;page-break-before:auto}.title .a{font-size:1.2em;margin-top:2em}blockquote{margin:1em 2em;font-style:italic}nav ol{list-style:none;padding:0}nav li{margin:.4em 0}img.cover{max-width:100%;max-height:100%;display:block;margin:0 auto}`;
  const files=[{name:'mimetype',data:'application/epub+zip'},{name:'META-INF/container.xml',data:'<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'},{name:'OEBPS/style.css',data:css}];
  const man=[],spine=[],navli=[],ncx=[];
  const epImgs=new Map();const imgSrc=a=>{if(!epImgs.has(a.id)){const d=dataBytes(a.data);if(d){epImgs.set(a.id,'images/'+a.id+'.'+d.ext);files.push({name:'OEBPS/images/'+a.id+'.'+d.ext,data:d.bin});man.push(`<item id="im${a.id}" href="images/${a.id}.${d.ext}" media-type="${d.mime}"/>`)}}return epImgs.get(a.id)||''};
  if(!o.cover&&ASSETS.get(P.meta.cover))o={...o,cover:ASSETS.get(P.meta.cover).data};
  if(o.cover){const m=o.cover.match(/^data:(image\/\w+);base64,(.*)$/);if(m){const bin=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));const ext=m[1].split('/')[1].replace('jpeg','jpg');files.push({name:'OEBPS/cover.'+ext,data:bin});man.push(`<item id="cover-img" href="cover.${ext}" media-type="${m[1]}" properties="cover-image"/>`);files.push({name:'OEBPS/cover.xhtml',data:xhtml('Couverture',`<div><img class="cover" src="cover.${ext}" alt="${xe(P.title)}"/></div>`)});man.push('<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>');spine.push('<itemref idref="cover" linear="yes"/>')}}
  files.push({name:'OEBPS/titre.xhtml',data:xhtml(P.title,`<div class="title"><h1>${xe(P.title)}</h1>${P.subtitle?`<p class="ctr"><em>${xe(P.subtitle)}</em></p>`:''}<p class="ctr a">${xe(P.author||'')}</p></div>`)});man.push('<item id="titre" href="titre.xhtml" media-type="application/xhtml+xml"/>');spine.push('<itemref idref="titre"/>');
  let lastPart='';
  B.forEach((c,i)=>{const f='chap'+String(i+1).padStart(3,'0')+'.xhtml';const head=c.num||c.title||('Chapitre '+(i+1));
    let body='';if(c.part&&c.part!==lastPart){body+=`<p class="part">${xe(c.part)}</p>`;lastPart=c.part}
    const f0=FN.list.length;body+=`<section epub:type="chapter"><h1>${xe(head)}</h1>${c.num&&c.title?`<h2 class="ct">${xe(c.title)}</h2>`:''}${c.scenes.map(bl=>blocksHtml(bl,o.sep||'*',imgSrc)).join(`\n<p class="sep">${xe(o.sep||'*')}</p>\n`)}${fnBlock(f0)}</section>`;
    files.push({name:'OEBPS/'+f,data:xhtml(head,body)});man.push(`<item id="c${i}" href="${f}" media-type="application/xhtml+xml"/>`);spine.push(`<itemref idref="c${i}"/>`);
    const lab=c.num&&c.title?c.num+' – '+c.title:head;navli.push(`<li><a href="${f}">${xe(lab)}</a></li>`);ncx.push(`<navPoint id="n${i}" playOrder="${i+1}"><navLabel><text>${xe(lab)}</text></navLabel><content src="${f}"/></navPoint>`)});
  files.push({name:'OEBPS/nav.xhtml',data:xhtml('Sommaire',`<nav epub:type="toc" id="toc"><h1>Sommaire</h1><ol>${navli.join('')}</ol></nav>`)});man.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>');
  files.push({name:'OEBPS/toc.ncx',data:`<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${xe(P.title)}</text></docTitle><navMap>${ncx.join('')}</navMap></ncx>`});man.push('<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>');
  man.push('<item id="css" href="style.css" media-type="text/css"/>');
  files.push({name:'OEBPS/content.opf',data:`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="fr"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${id}</dc:identifier><dc:title>${xe(P.title)}</dc:title><dc:creator>${xe(P.author||'Anonyme')}</dc:creator><dc:language>fr</dc:language>${P.genre?`<dc:subject>${xe(P.genre)}</dc:subject>`:''}<meta property="dcterms:modified">${mod}</meta>${o.cover?'<meta name="cover" content="cover-img"/>':''}</metadata><manifest>${man.join('')}</manifest><spine toc="ncx">${spine.join('')}</spine></package>`});
  return makeZip(files);
}
/* ============ Markdown / texte / HTML ============ */
function exportMd(o){fnReset();const B=bookModel(o);let s=`# ${P.title}\n\n${P.author?'*'+P.author+'*\n\n':''}`;let lp='';B.forEach(c=>{if(c.part&&c.part!==lp){s+=`\n# ${c.part}\n\n`;lp=c.part}s+=`## ${[c.num,c.title].filter(Boolean).join(' – ')||'Chapitre'}\n\n`;c.scenes.forEach((bl,i)=>{if(i)s+=`\n${o.sep||'* * *'}\n\n`;bl.forEach(b=>{if(b.k==='brk'){s+=`${o.sep||'* * *'}\n\n`;return}if(b.k==='img'){s+=`*[Illustration${b.a.caption?' : '+b.a.caption:''}]*\n\n`;return}let t=b.r.map(x=>{if(x.fn)return'[^'+fnNum(x.fn)+']';let v=x.t;if(x.i&&v.trim())v='*'+v+'*';if(x.b&&v.trim())v='**'+v+'**';return v}).join('');s+=(b.k==='q'?'> ':b.k==='h'?'### ':'')+t+'\n\n'})})});if(FN.list.length)s+='\n'+FN.list.map((f,i)=>`[^${i+1}]: ${f.t}`).join('\n')+'\n';return s}
function exportTxt(o){fnReset();const B=bookModel(o);let s=P.title.toUpperCase()+'\n'+(P.author||'')+'\n\n\n';B.forEach(c=>{s+=[c.num,c.title].filter(Boolean).join(' – ')+'\n\n';c.scenes.forEach((bl,i)=>{if(i)s+='\n'+(o.sep||'*')+'\n\n';bl.forEach(b=>{s+=b.k==='brk'?(o.sep||'*')+'\n\n':b.k==='img'?'[Illustration'+(b.a.caption?' : '+b.a.caption:'')+']\n\n':b.r.map(x=>x.fn?'['+fnNum(x.fn)+']':x.t).join('')+'\n\n'})});s+='\n\n'});s+=FN.list.length?'NOTES\n\n'+FN.list.map((f,i)=>`[${i+1}] ${f.t}`).join('\n')+'\n':'';return s}
function bookHtml(o,forPrint){
  fnReset();const B=bookModel(o);let toc='',body='',lp='';
  B.forEach((c,i)=>{const head=c.num||c.title||'';if(c.part&&c.part!==lp){body+=`<section class="part"><h1>${esc(c.part)}</h1></section>`;lp=c.part}
    toc+=`<li><span>${esc([c.num,c.title].filter(Boolean).join(' – '))}</span>${forPrint?`<a href="#ch${i}"></a>`:''}</li>`;
    const f0=FN.list.length;body+=`<section class="chap" id="ch${i}"><h2>${esc(head)}</h2>${c.num&&c.title?`<h3 class="ct">${esc(c.title)}</h3>`:''}${c.scenes.map(bl=>blocksHtml(bl,o.sep||'*')).join(`<p class="sep">${esc(o.sep||'*')}</p>`)}${fnBlock(f0)}</section>`});
  return{toc,body};
}
function exportHtml(o){const{toc,body}=bookHtml(o);return`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(P.title)}</title><style>body{max-width:38em;margin:0 auto;padding:3em 1.2em;font:1.15rem/1.7 Literata,Georgia,serif;color:#1d1820;background:#fff}p{margin:0;text-indent:1.5em;text-align:justify;hyphens:auto}p.first,p.sep,p.ctr{text-indent:0}p.sep,p.ctr{text-align:center}p.sep{margin:1.4em 0}h1{text-align:center;font-size:2.4em;margin:2em 0 .2em}h2{text-align:center;margin:4em 0 .3em}h3.ct{text-align:center;font-style:italic;font-weight:400;margin:0 0 2em}.part h1{margin:5em 0}.a{text-align:center;font-size:1.2em}ol{list-style:none;padding:0}figure{text-align:center;margin:1.5em 0}figure img{max-width:100%;border-radius:4px}figcaption{font-size:.85em;font-style:italic}@media(prefers-color-scheme:dark){body{background:#18141a;color:#e9e3ec}}</style></head><body><h1>${esc(P.title)}</h1><p class="a ctr">${esc(P.author||'')}</p>${o.toc?`<h2>Sommaire</h2><ol>${toc}</ol>`:''}${body}</body></html>`}

/* ============ Impression / PDF ============ */
function printBook(o){
  if(/^https?:$/.test(location.protocol)&&o.paged!==false)return printPaged(o);
  return printInline(o)}
function printCss(o,paged){const sizes={a5:'148mm 210mm',poche:'110mm 178mm',us:'6in 9in',a4:'210mm 297mm',royal:'156mm 234mm'};const fs=o.fontSize||11;const R=paged?'':'#print-root ';const fam=`'${o.font||'Literata'}',Georgia,serif`;
  return `@page{size:${sizes[o.paper]||sizes.a5};margin:${o.paper==='a4'?'25mm 25mm 22mm':'18mm 16mm 20mm 18mm'};@bottom-center{content:counter(page);font:${fs-1.5}pt ${fam}}${paged?`@top-center{content:string(chap);font:italic ${fs-2}pt ${fam};color:#555}`:''}}
  @page:first{@bottom-center{content:none}@top-center{content:none}}@page tp{@bottom-center{content:none}@top-center{content:none}}@page chapstart{@top-center{content:none}}
  ${paged?'body':'#print-root'}{font:${fs}pt/1.45 ${fam};color:#000;hyphens:auto;-webkit-hyphens:auto;margin:0}
  ${R}p{margin:0;text-indent:1.4em;text-align:justify;orphans:2;widows:2}
  ${R}p.first,${R}p.sep,${R}p.ctr,${R}p.fnt{text-indent:0}${R}p.sep,${R}p.ctr{text-align:center}${R}p.sep{margin:1em 0}
  ${R}.tp{page:tp;height:${paged?'auto':'100vh'};padding-top:${paged?'30%':'0'};display:flex;flex-direction:column;justify-content:center;text-align:center;break-after:page}
  ${R}.tp h1{font-size:${fs*2.3}pt;margin:0 0 .4em;line-height:1.15}${R}.tp .a{font-size:${fs*1.3}pt;margin-top:2em}
  ${R}.toc{page:tp;break-after:page}${R}.toc h2{text-align:center;margin:3em 0 1.5em;font-weight:600}${R}.toc ol{list-style:none;padding:0;margin:0}${R}.toc li{margin:.45em 0;display:flex;gap:.4em}${R}.toc li a{color:#000;text-decoration:none;flex:1}
  ${paged?'.toc li a::after{content:target-counter(attr(href),page);float:right}':''}
  ${R}.chap{break-before:${o.recto?'right':'page'}}${R}.chap h2{text-align:center;font-size:${fs*1.6}pt;font-weight:600;margin:${o.paper==='a4'?'4em':'5em'} 0 .4em;string-set:chap content(text)}
  ${R}h3.ct{text-align:center;font-weight:400;font-style:italic;margin:0 0 2.5em}
  ${R}.part{break-before:page;page:tp;height:${paged?'auto':'90vh'};padding-top:${paged?'40%':'0'};display:flex;align-items:center;justify-content:center}${R}.part h1{font-size:${fs*1.8}pt;text-transform:uppercase;letter-spacing:.12em;font-weight:500}
  ${R}blockquote{margin:.8em 2em;font-style:italic}${R}figure{margin:1em 0;text-align:center;break-inside:avoid}${R}figure img{max-width:100%;max-height:${paged?'120mm':'70vh'}}${R}figcaption{font-size:.85em;font-style:italic}
  ${R}sup.fnr{font-size:.65em;line-height:0}${R}sup.fnr a{color:#000;text-decoration:none}${R}aside.notes{margin-top:2em;font-size:.85em;break-inside:avoid}${R}aside.notes hr{width:30%;margin:0 0 .6em;border:0;border-top:.5pt solid #000}${R}aside.notes a{color:#000;text-decoration:none}`}
function bookPrintBody(o){const{toc,body}=bookHtml(o,true);return`${o.titlePage?`<div class="tp"><h1>${esc(P.title)}</h1>${P.subtitle?`<div><i>${esc(P.subtitle)}</i></div>`:''}<div class="a">${esc(P.author||'')}</div></div>`:''}${o.toc?`<nav class="toc"><h2>Sommaire</h2><ol>${toc.replace(/<li><span>(.*?)<\/span><a href="#(ch\d+)"><\/a><\/li>/g,'<li><a href="#$2">$1</a></li>')}</ol></nav>`:''}${body}`}
function printPaged(o){const w=window.open('','_blank');if(!w){toast('La fenêtre d’impression a été bloquée : autorise les fenêtres pour ce site.');return printInline(o)}
  const base=location.href.replace(/[#?].*$/,'').replace(/[^/]*$/,'');const fonts=$$('style')[0].textContent.split('\n').filter(l=>l.startsWith('@font-face')).join('\n');
  w.document.open();w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><base href="${base}"><title>${esc(P.title)}</title><style>${fonts}</style><style>${printCss(o,true)}</style><style>@media screen{body{background:#e9e6ec}.pagedjs_pages{display:flex;flex-direction:column;align-items:center;gap:14px;padding:20px 0}.pagedjs_page{background:#fff;box-shadow:0 2px 12px #0002}}#wait{position:fixed;inset:0;display:grid;place-items:center;font:16px system-ui;background:#fff;z-index:9}</style><script>window.PagedConfig={auto:true,before:()=>{document.getElementById('wait')?.remove()},after:()=>{setTimeout(()=>window.print(),300)}}<\/script><script src="vendor/paged.polyfill.min.js"><\/script></head><body><div id="wait">Mise en page du livre…</div>${bookPrintBody(o)}</body></html>`);w.document.close()}
function printInline(o){const root=$('#print-root');root.innerHTML=`<style>${printCss(o,false)}</style>${bookPrintBody(o)}`;setTimeout(()=>{window.print()},120)}

/* ============ Bible de l'histoire & synopsis ============ */
function bibleDocx(){
  let b=dT('TitreLivre','Bible de l’histoire')+dT('Auteur',P.title);
  const field=(l,v)=>v?dP('Normal',[{t:l+' : ',b:true},{t:v}],'<w:spacing w:after="80"/>'):'';
  b+=dT('Heading1','Personnages');
  P.characters.forEach(c=>{b+=dT('Heading2',c.name+(c.role?' — '+c.role:''));
    [['Surnoms',c.aliases],['Âge',c.age],['Études',c.study],['Volley',[c.vPos,c.vNum?'n°'+c.vNum:'',c.vTeam].filter(Boolean).join(' · ')],['Apparence',c.look],['Personnalité',c.perso],['Passé',c.past],['Blessure',c.wound],['Désir (ce qu’il·elle veut)',c.want],['Besoin (ce qu’il·elle doit apprendre)',c.need],['Peur',c.fear],['Arc',c.arc],['Voix, tics de langage',c.voice],['Notes',c.notes]].forEach(([l,v])=>b+=field(l,v))});
  if(P.relations.length){b+=dT('Heading1','Relations');P.relations.forEach(r=>{const a=charById(r.a),c=charById(r.b);if(a&&c)b+=field(a.name+' ↔ '+c.name,[REL_TYPES.find(t=>t.k===r.type)?.l,r.label,r.evo].filter(Boolean).join(' — '))})}
  b+=dT('Heading1','Univers');WORLD_CATS.forEach(cat=>{const it=P.world.filter(w=>(w.cat||'Autre')===cat);if(!it.length)return;b+=dT('Heading2',cat);it.forEach(w=>{b+=dT('Heading3',w.name);(w.desc||'').split('\n').filter(Boolean).forEach(l=>b+=dT('Normal',l,'<w:spacing w:after="80"/>'))})});
  if(P.events.length){b+=dT('Heading1','Calendrier');[...P.events].sort((a,c)=>(a.date||'').localeCompare(c.date||'')).forEach(e=>b+=field(fdate(e.date)||'Sans date',e.title+(e.notes?' — '+e.notes:'')))}
  const tr=P.tropes.filter(t=>t.on);if(tr.length){b+=dT('Heading1','Tropes');tr.forEach(t=>b+=field(t.name,t.notes||'✓'))}
  return docxPackage(b,{mode:'a4',title:'Bible – '+P.title,author:P.author});
}
function synopsisDocx(){
  let b=dT('TitreLivre','Synopsis détaillé')+dT('Auteur',P.title);
  P.chapters.forEach((c,i)=>{b+=dT('Heading2',chLabel(c,i)+(c.summary?'':''));if(c.summary)b+=dT('Normal',c.summary,'<w:spacing w:after="120"/>');
    c.scenes.forEach(s=>{const pov=charById(s.pov);b+=dP('Normal',[{t:(s.title||'Scène')+(pov?' ('+pov.name+')':'')+' : ',b:true},{t:s.summary||'—'}],'<w:spacing w:after="80"/><w:ind w:left="360"/>')})});
  return docxPackage(b,{mode:'a4',title:'Synopsis – '+P.title,author:P.author});
}

/* ============ Import ============ */
async function importText(file){
  const name=file.name.toLowerCase();let paras=[];
  if(name.endsWith('.docx')){
    const z=await unzip(await readFile(file,'buf'));const xml=await z._read('word/document.xml');if(!xml)throw new Error('document Word illisible');
    const doc=new DOMParser().parseFromString(xml,'application/xml');const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    doc.getElementsByTagNameNS(NS,'p');[...doc.getElementsByTagNameNS(NS,'p')].forEach(p=>{
      const st=p.getElementsByTagNameNS(NS,'pStyle')[0]?.getAttribute('w:val')||'';const isH=/^(heading|titre)\s?[1-3]$|^partie$/i.test(st);
      let html='';[...p.getElementsByTagNameNS(NS,'r')].forEach(r=>{const b=r.getElementsByTagNameNS(NS,'b').length&&r.getElementsByTagNameNS(NS,'b')[0].getAttribute('w:val')!=='0',i=r.getElementsByTagNameNS(NS,'i').length&&r.getElementsByTagNameNS(NS,'i')[0].getAttribute('w:val')!=='0';let t='';[...r.childNodes].forEach(n=>{if(n.localName==='t')t+=n.textContent;else if(n.localName==='tab')t+=' ';else if(n.localName==='br')t+='\n'});if(!t)return;let h=esc(t);if(i)h='<i>'+h+'</i>';if(b)h='<b>'+h+'</b>';html+=h});
      if(/^\s*TOC\b/.test(p.getElementsByTagNameNS(NS,'instrText')[0]?.textContent||''))return;const txt=[...p.getElementsByTagNameNS(NS,'t')].map(t=>t.textContent).join('').trim();if(/^(title|titrelivre|auteur|petit|toc\s?\d*|subtitle)$/i.test(st)||/^(sommaire|table des matières)/i.test(txt))return;paras.push({h:isH,txt,html,sub:/soustitre/i.test(st)})});
  }else{
    let t=await readFile(file);if(name.endsWith('.html')||name.endsWith('.htm')){const d=new DOMParser().parseFromString(t,'text/html');t=[...d.body.querySelectorAll('h1,h2,h3,p,div')].map(e=>(/^H/.test(e.tagName)?'# ':'')+e.textContent).join('\n\n')}
    t.replace(/\r/g,'').split(/\n\s*\n|\n(?=\s*[—–-]\s)/).forEach(b=>{const x=b.replace(/\n/g,' ').trim();if(!x)return;const md=x.match(/^#{1,3}\s+(.*)/);const txt=md?md[1]:x;let html=esc(txt).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(?<![\w*])\*(?!\s)(.+?)\*(?!\w)/g,'<i>$1</i>');paras.push({h:!!md,txt,html})});
  }
  // découpage en chapitres / scènes
  const chs=[];let ch=null,sc=null;const isChap=p=>p.h||/^(chapitre|chapter|prologue|épilogue|epilogue|partie)\b/i.test(p.txt)&&p.txt.length<80;
  const newCh=t=>{ch={id:uid('c'),title:t,part:'',summary:'',open:false,scenes:[]};chs.push(ch);sc=null};
  const newSc=()=>{sc={id:uid('s'),title:'Scène '+(ch.scenes.length+1),html:'',status:'brouillon'};ch.scenes.push(sc)};
  paras.forEach(p=>{if(!p.txt)return;
    if(isChap(p)){if(ch&&!ch.scenes.length){if(/^partie\b/i.test(ch.title)&&!/^partie\b/i.test(p.txt)){const part=ch.title;ch.title=p.txt;ch.part=part}else ch.title=p.txt}else{const part=ch?.part||'';newCh(p.txt);if(/^partie\b/i.test(p.txt)){}else ch.part=part}return}
    if(ch&&!ch.scenes.length&&(p.sub||(p.txt.length<70&&!/[.!?…»]$/.test(p.txt)&&!/^[—–-]/.test(p.txt)&&/^(chapitre|chapter)\s+[\divxlc]+$/i.test(ch.title)))){ch.title=p.txt;return}if(!ch)newCh('Chapitre 1');if(/^(\*\s*){1,3}$|^#{1,3}$|^[~•◆✦❧]+$|^(\*\s?){3}$/.test(p.txt)){newSc();return}if(!sc)newSc();
    const dlg=/^[—–-]\s/.test(p.txt);sc.html+=`<p${dlg?' class="dlg"':''}>${p.html||esc(p.txt)}</p>`});
  return chs;
}
