import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(new URL('../backend/package.json', import.meta.url));

// Test the real isolated connected UI. No rules are disabled. Automated checks
// supplement, but cannot replace, screen-reader and physical-device acceptance.
export async function auditMobileAccessibility(page, out) {
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const reports=[];
  const views=[['login',"go('login')"],['home',"go('home')"],['services',"go('hizmetler')"],
    ['request-category','startRequestFlow()'],['request-address',"Object.assign(state.requestFlow,{step:1,category:'Su arızası'});render()"],
    ['request-location',"state.requestFlow.step=2;render()"],['request-review',"state.requestFlow.step=3;render()"],
    ['tracking',"go('tracking')"],['profile',"go('profile')"],['notifications',"go('notifications')"],
    ...['animals','agriculture','tourism','emergency','pharmacy','surveys','events'].map(x=>['module-'+x,`openCitizenModule('${x}')`]),
    ...['center','security','preferences','profile','accessibility','search','appointments','bookings','privacy','payments','notifications'].map(x=>['platform-'+x,`openPlatform('${x}')`])];
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>{state.theme=theme;screenWrap.dataset.theme=theme;},theme);
    for(const [name,action] of views){
      await page.evaluate(action);
      // Home navigation refreshes real API data and may re-render AFTER the
      // entrance animation first ends. Audit the settled UI, not a translucent
      // frame halfway through that second render. No axe rules are disabled.
      await page.waitForFunction(()=>!document.querySelector('.connection-status button:disabled'));
      await page.waitForFunction(()=>document.querySelector('#screenWrap').getAnimations({subtree:true}).every(a=>a.playState!=='running'||!Number.isFinite(a.effect?.getComputedTiming().endTime)));
      await page.waitForTimeout(50);
      const result=await page.evaluate(()=>axe.run('#screenWrap',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
      reports.push({name,theme,violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target,html:n.html,summary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))});
    }
  }
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>{state.theme=theme;screenWrap.dataset.theme=theme;document.documentElement.classList.add('a11y-highContrast','a11y-largeText');},theme);
    for(const view of ['profile','preferences','search']){
      await page.evaluate(view=>openPlatform(view),view);await page.waitForTimeout(220);
      const result=await page.evaluate(()=>axe.run('#screenWrap',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
      reports.push({name:'large-high-contrast-'+view,theme,violations:result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
    }
  }
  await page.evaluate(()=>document.documentElement.classList.remove('a11y-highContrast','a11y-largeText'));
  await page.evaluate("go('home')");await page.screenshot({path:resolve(out,'final-mobile-dark.png')});
  await writeFile(resolve(out,'accessibility.json'),JSON.stringify({engine:require('axe-core/package.json').version,scope:'Isolated connected mobile UI; automatic checks, not WCAG certification',reports},null,2));
  const violations=reports.flatMap(r=>r.violations.map(v=>r.name+'/'+r.theme+': '+v.id));
  console.log('ACCESSIBILITY '+reports.length+' screens/states, '+violations.length+' violations');
  if(process.env.A11Y_ENFORCE==='1')assert.deepEqual(violations,[]);
}
