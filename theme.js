'use strict';
/* Appearance is deliberately stored separately from the workout database. */
(() => {
  const key = 'bobbys-workout-log-appearance-v1';
  const themes = {
    performance: {name:'Performance', desc:'Charcoal · teal', bg:'#101719', panel:'#1c292c', accent:'#2dd4bf', text:'#f3f7f7'},
    iron: {name:'Iron', desc:'Graphite · red', bg:'#181818', panel:'#272727', accent:'#f05b4f', text:'#f5f5f5'},
    endurance: {name:'Endurance', desc:'Midnight · blue', bg:'#142234', panel:'#20354c', accent:'#6cb7ff', text:'#eff6ff'},
    daylight: {name:'Daylight', desc:'Off-white · forest green', bg:'#f5f7f6', panel:'#ffffff', accent:'#177a55', text:'#20332c'},
    classic: {name:'Classic Iron', desc:'Original metal theme', bg:'#090707', panel:'#390e10', accent:'#ff8177', text:'#fff2ee'},
    system: {name:'Match device', desc:'Performance dark / Daylight light', bg:'#101719', panel:'#ffffff', accent:'#2dd4bf', text:'#f3f7f7'}
  };
  const media=matchMedia('(prefers-color-scheme: dark)');
  let preference='performance';
  try { const value=localStorage.getItem(key); if(Object.hasOwn(themes,value)) preference=value; } catch {}
  function apply(){
    const resolved=preference==='system'?(media.matches?'performance':'daylight'):preference;
    document.documentElement.dataset.theme=resolved;
    document.documentElement.dataset.themePreference=preference;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',themes[resolved].bg);
    document.querySelectorAll('[data-theme-option]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeOption===preference)));
    const label=document.querySelector('#appearance-current');
    if(label)label.textContent=themes[preference].name;
  }
  apply();
  if(media.addEventListener)media.addEventListener('change',()=>{if(preference==='system')apply();});
  else media.addListener(()=>{if(preference==='system')apply();});
  document.addEventListener('DOMContentLoaded',()=>{
    const dialog=document.querySelector('#appearance-dialog');
    const list=document.querySelector('#theme-options');
    for(const [id,t] of Object.entries(themes)) {
      const button=document.createElement('button');
      button.type='button';button.className='theme-choice';button.dataset.themeOption=id;
      button.innerHTML='<span class="theme-sample" aria-hidden="true" style="--sample-bg:'+t.bg+';--sample-panel:'+t.panel+';--sample-accent:'+t.accent+';--sample-text:'+t.text+'"><i></i><b></b><em></em></span><span class="theme-copy"><strong>'+t.name+'</strong><small>'+t.desc+'</small></span><span class="theme-check" aria-hidden="true">✓</span>';
      button.onclick=()=>{preference=id;try{localStorage.setItem(key,id);}catch{}apply();};
      list.append(button);
    }
    apply();
    document.querySelector('#appearance-tab').onclick=()=>dialog.showModal();
  });
})();
