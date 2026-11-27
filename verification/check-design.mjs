import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css=await readFile(new URL('../mobile_app/premium.css',import.meta.url),'utf8');
const blocks=[css.match(/:root\s*\{([^}]+)\}/s)[1],css.match(/\[data-theme="dark"\]\s*\{([^}]+)\}/s)[1]];
const colors={};let checks=0;
function luminance(hex){
  const value=hex.slice(1);const channels=value.length===3?[...value].map(c=>c+c):value.match(/../g);
  const rgb=channels.map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
for(const block of blocks){
  for(const [,key,color] of block.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]{3,6})\s*;/gi))colors[key]=color;
  for(const [fg,bg] of [['ink','card'],['ink-2','card'],['ink','bg'],['ink-2','bg'],['on-action','action'],['blue','blue-dim'],['green','green-dim'],['danger','danger-dim'],['gold','gold-dim'],['turq','turq-dim'],['earth','earth-dim']]){
    const a=luminance(colors[fg]),b=luminance(colors[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    assert.ok(ratio>=4.5,`${fg}/${bg} text contrast ${ratio.toFixed(2)} is below 4.5:1`);checks++;
  }
}
assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
assert.match(css,/:focus-visible/);
const sw=await readFile(new URL('../mobile_app/sw.js',import.meta.url),'utf8');
assert.match(sw,/premium\.css/);assert.match(sw,/premium\.js/);
console.log(`PASS ${checks} semantic mobile text contrast pairs, reduced motion, focus and offline asset registration.`);
