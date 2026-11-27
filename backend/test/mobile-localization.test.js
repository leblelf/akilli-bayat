import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
const source=await readFile(new URL('../../mobile_app/platform-i18n.js',import.meta.url),'utf8');
function fixture(){const dom=new JSDOM('<main><button>Talep Oluştur</button><div class="cat-item"><span>Su arızası</span></div><div class="content-article"><h3>Talep Oluştur</h3></div><input placeholder="Başlık, adres veya takip no ara" value="Türkçe kullanıcı girdisi"></main>',{url:'https://example.test',runScripts:'outside-only'});dom.window.localStorage.setItem('bayat-accessibility','{broken');const context=dom.getInternalVMContext();vm.runInContext(source,context);return {dom,context,run:text=>vm.runInContext(text,context)};}
test('all central interface entries contain six nonempty translations',()=>{
  const {dom,run}=fixture();try{assert.equal(run('Object.values(PLATFORM_MESSAGES).concat(LEGACY_UI_MESSAGES).every(row=>row.length===6&&row.every(v=>typeof v==="string"&&v.trim().length>0))'),true);}finally{dom.window.close();}
});
test('six-language UI translation preserves authored content and field values',()=>{
  for(const lang of ['tr','en','de','ru','ar','fr']){const {dom,run}=fixture();try{
    run(`platformLanguage='${lang}';applyPlatformPreferences();translatePlatformChrome()`);
    assert.equal(dom.window.document.documentElement.dir,lang==='ar'?'rtl':'ltr');
    assert.equal(dom.window.document.querySelector('.content-article h3').textContent,'Talep Oluştur');
    assert.equal(dom.window.document.querySelector('input').value,'Türkçe kullanıcı girdisi');
    if(lang!=='tr')assert.notEqual(dom.window.document.querySelector('button').textContent,'Talep Oluştur');
    assert.equal(run("translateUiText('Su arızası')"),dom.window.document.querySelector('.cat-item span').textContent);
  }finally{dom.window.close();}}
});
test('damaged local preferences and invalid dates do not break startup',()=>{
  const {dom,run}=fixture();try{assert.equal(dom.window.localStorage.getItem('bayat-accessibility'),null);assert.equal(run("localeDate('invalid-date')"),'—');assert.equal(run("localeDate(null)"),'—');}finally{dom.window.close();}
});
