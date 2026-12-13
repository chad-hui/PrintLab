import React,{useState} from 'react';
import * as OpenCC from 'opencc-js/cn2t';
import EN from './i18n/en.json';

// UI language layer. The UI source text is Simplified Chinese (zh-CN).
// zh-TW converts it with OpenCC (cn -> Taiwan phrases); en uses a phrase dictionary.
// Applied to text nodes and a few attributes, so server-supplied text is covered too.
export const LANGS=[['zh-TW','繁體中文'],['zh-CN','简体中文'],['en','English']];
const KEY='printlab.lang',HAN=/[一-鿿]/,ATTRS=['aria-label','title','placeholder','alt'];
const saved=(()=>{try{return localStorage.getItem(KEY)}catch{return null}})();
let lang=LANGS.some(l=>l[0]===saved)?saved:'zh-TW';
const toTW=OpenCC.Converter({from:'cn',to:'twp'});
const KEYS=Object.keys(EN).filter(k=>k.length>=3).sort((a,b)=>b.length-a.length);
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function toEN(s){
  if(!HAN.test(s))return s;
  const t=s.trim(),tn=t.replace(/\s+/g,' ');
  if(EN[t])return s.replace(t,EN[t]);
  if(EN[tn])return s.replace(t,EN[tn]);
  const tc=tn.replace(/ ?([\u3000-\u303f\uff00-\uffef]) ?/g,'$1');
  if(EN[tc])return s.replace(t,EN[tc]);
  let o=s.replace(/(\d{4})年(\d{1,2})月(\d{1,2})日/g,(_,y,m,d)=>`${MONTHS[m-1]||m} ${d}, ${y}`)
          .replace(/(\d{1,2})月(\d{1,2})日/g,(_,m,d)=>`${MONTHS[m-1]||m} ${d}`);
  for(const k of KEYS)if(o.includes(k))o=o.split(k).join(` ${EN[k]} `);
  return o.replace(/ {2,}/g,' ').replace(/\s+([,.;:!?)])/g,'$1').replace(/([("])\s+/g,'$1');
}
const convert=s=>lang==='zh-TW'?toTW(s):lang==='en'?toEN(s):s;
const inDoc=n=>{const e=n.nodeType===1?n:n.parentElement;return !!(e&&e.closest('.markdown'))};

const textState=new WeakMap(),attrState=new WeakMap();
const skip=n=>{const e=n.nodeType===1?n:n.parentElement;return !e||/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(e.tagName)||!!e.closest('[translate="no"]')};
function doText(n){
  if(skip(n))return;
  const st=textState.get(n),src=st&&n.data===st.out?st.src:n.data,out=lang==='en'&&inDoc(n)?src:convert(src);
  if(out!==n.data)n.data=out;
  textState.set(n,{src,out});
}
function doAttrs(e){
  if(skip(e))return;
  let m=attrState.get(e);if(!m)attrState.set(e,m={});
  for(const a of ATTRS){
    const v=e.getAttribute(a);if(v==null)continue;
    const st=m[a],src=st&&v===st.out?st.src:v,out=convert(src);
    if(out!==v)e.setAttribute(a,out);
    m[a]={src,out};
  }
}
function walk(root){
  if(root.nodeType===3)return doText(root);
  if(root.nodeType!==1)return;
  doAttrs(root);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  for(let n=w.nextNode();n;n=w.nextNode())n.nodeType===3?doText(n):doAttrs(n);
}
let titleSrc=document.title,titleOut=document.title;
function doTitle(){
  const src=document.title===titleOut?titleSrc:document.title,out=convert(src);
  titleSrc=src;titleOut=out;if(out!==document.title)document.title=out;
}
function applyAll(){document.documentElement.lang=lang;doTitle();walk(document.body)}
export function setLang(l){
  if(!LANGS.some(x=>x[0]===l))return;
  lang=l;try{localStorage.setItem(KEY,l)}catch{}
  applyAll();
}
export function startI18n(){
  new MutationObserver(recs=>{
    for(const r of recs){
      if(r.type==='characterData')doText(r.target);
      else if(r.type==='attributes')doAttrs(r.target);
      else r.addedNodes.forEach(walk);
    }
    doTitle();
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  applyAll();
}
export function LangSwitch(){
  const [v,setV]=useState(lang);
  return <select className="lang-select" translate="no" aria-label="Language" value={v} onChange={e=>{setV(e.target.value);setLang(e.target.value)}}>
    {LANGS.map(([c,n])=><option key={c} value={c}>{n}</option>)}
  </select>;
}
