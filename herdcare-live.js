/* Optional live integrations for the HerdCare browser workspace. */
(() => {
  const read = () => {
    try { return JSON.parse(localStorage.getItem('herdcare-working-prototype-v1')) || {}; }
    catch { return {}; }
  };
  const profile = () => {
    const s = read();
    return (s.cattle || []).find(a => a.id === s.selected) || s.cattle?.[0];
  };
  const context = () => {
    const a = profile();
    if (!a) return 'No animal selected.';
    return JSON.stringify({name:a.name,species:a.species,breed:a.breed,age:a.age,
      temperature:a.temp,diet:a.diet,reminders:a.meds,notes:(a.notes||[]).slice(0,5)});
  };
  const reply = question => {
    const a = profile();
    if (!a) return 'Select an animal or add a profile first.';
    const q = question.toLowerCase();
    const name = a.name || 'the selected animal';
    if (/record|profile|history|last reading|temperature|sensor|तापमान|इतिहास/.test(q)) {
      const r = (a.readings || []).at(-1);
      const notes = (a.notes || []).slice(0,3).map(n => [n.date,n.title,n.detail].filter(Boolean).join(' · '));
      return name + ' · ' + (a.species || 'Species not recorded') +
        '\nLatest recorded temperature: ' + (a.temp ?? 'Not recorded') + (a.temp != null ? '°C' : '') +
        (r ? '\nLast reading: ' + (r.at || 'Time not recorded') + ' · ' + (r.source || 'Source not recorded') : '') +
        '\nRecent notes: ' + (notes.join('\n') || 'None recorded') +
        '\nA veterinarian can interpret readings in context.';
    }
    if (/diet|feed|fodder|आहार|খাদ্য/.test(q)) {
      const items = (a.diet || []).map(d => Array.isArray(d) ? d.filter(Boolean).join(' · ') : d.name || '');
      return name + '’s recorded diet\n' + (items.join('\n') || 'No diet items saved.') +
        '\nHas appetite or water intake changed? Review ration changes with your veterinarian or nutritionist.';
    }
    if (/medication|medicine|reminder|vaccine|vaccination|दवा|टीक/.test(q)) {
      const items = (a.meds || []).map(m => [m.name,m.detail,m.due].filter(Boolean).join(' · '));
      return name + '’s saved care reminders\n' + (items.join('\n') || 'No reminders saved.') +
        '\nConfirm medication changes and vaccination schedules with your veterinarian.';
    }
    return null;
  };
  window.HerdCareLive = {context,reply};
  let device = null, characteristic = null, listener = null;
  const panel = document.createElement('dialog');
  panel.id = 'herdcare-live-panel';
  panel.style.cssText = 'width:min(510px,94vw);max-height:88vh;overflow:auto;border:1px solid #b9cdbd;border-radius:16px;padding:22px;color:#173d2a;background:white;box-shadow:0 20px 60px #173d2a44';
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Live integrations</h2><button type="button" class="button ghost" data-close>Close</button></div>
    <p>Connect a compatible thermometer or search the US FDA veterinary adverse-event dataset.</p>
    <section style="border-top:1px solid #dce5dc;padding:14px 0">
      <h3>Bluetooth thermometer</h3>
      <label>Animal <select data-animal style="display:block;width:100%;padding:8px"></select></label>
      <p>Requires a veterinary-appropriate device exposing the Bluetooth Health Thermometer service. Readings are saved to the selected animal.</p>
      <button type="button" class="button primary" data-connect>Connect thermometer</button>
      <button type="button" class="button ghost" data-disconnect>Disconnect</button>
      <p data-device-status role="status">Disconnected</p>
    </section>
    <section style="border-top:1px solid #dce5dc;padding:14px 0">
      <h3>Veterinary drug event lookup</h3>
      <form data-search><label>Product name <input required maxlength="80" name="product" style="display:block;width:100%;padding:8px" placeholder="Enter a product name"></label>
      <button class="button primary" type="submit">Search openFDA</button></form>
      <p>Only the product query is sent to openFDA. Reports do not establish causation or treatment advice.</p>
      <div data-results role="status"></div>
      <a href="https://open.fda.gov/apis/animalandveterinary/event/" target="_blank" rel="noopener">About this dataset ↗</a>
    </section>
    <section style="border-top:1px solid #dce5dc;padding:14px 0">
      <h3>AI service</h3>
      <p>Aashu uses local animal records for supported questions. Open-ended AI requires a separately hosted service.</p>
      <form data-ai><label>Hosted Aashu endpoint <input name="endpoint" type="url" placeholder="https://your-service.example/chat" required style="display:block;width:100%;padding:8px"></label>
      <button class="button ghost" type="submit">Use endpoint for this session</button>
      <button class="button ghost" type="button" data-ai-reset>Use local replies</button></form>
      <p data-ai-status role="status">Local record-based replies available.</p>
    </section>`;
  document.body.append(panel);
  const el = q => panel.querySelector(q);
  const status = msg => { el('[data-device-status]').textContent = msg; };
  const disconnect = () => {
    if (characteristic && listener) characteristic.removeEventListener('characteristicvaluechanged',listener);
    if (device?.gatt?.connected) device.gatt.disconnect();
    device = characteristic = listener = null;
    status('Disconnected');
  };
  const open = () => {
    const s=read(), select=el('[data-animal]');
    select.replaceChildren();
    (s.cattle||[]).forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=(a.name||a.id)+' · '+a.id;select.append(o)});
    select.value=s.selected||select.value;
    panel.showModal();
  };
  el('[data-close]').onclick=()=>panel.close();
  const decode = v => {
    if(v.byteLength<5) return null;
    const flags=v.getUint8(0), mantissa=v.getUint32(1,true)&0xffffff;
    let m=mantissa;if(m&0x800000)m-=0x1000000;
    const exponent=v.getInt8(4);
    let value=m*Math.pow(10,exponent);
    if(flags&1)value=(value-32)*5/9;
    return Number.isFinite(value)&&value>=35&&value<=45?value:null;
  };
  el('[data-disconnect]').onclick=disconnect;
  el('[data-connect]').onclick=async()=>{
    const animalId=el('[data-animal]').value;
    if(!animalId){status('Add an animal first.');return}
    if(!navigator.bluetooth){status('Web Bluetooth is unavailable in this browser.');return}
    try{
      disconnect();
      const d=await navigator.bluetooth.requestDevice({filters:[{services:['health_thermometer']}]});
      device=d;
      const server=await d.gatt.connect();
      const service=await server.getPrimaryService('health_thermometer');
      characteristic=await service.getCharacteristic('temperature_measurement');
      listener=event=>{
        const temp=decode(event.target.value);
        if(temp===null){status('Reading outside supported range or invalid.');return}
        try{
          window.HerdCareTemperature.ingest({animalId,temp,source:'Bluetooth thermometer'});
          status('Saved '+temp.toFixed(1)+'°C for '+animalId+' at '+new Date().toLocaleTimeString());
        }catch(error){status('Reading could not be saved: '+error.message)}
      };
      characteristic.addEventListener('characteristicvaluechanged',listener);
      d.addEventListener('gattserverdisconnected',()=>{if(device===d)disconnect()},{once:true});
      await characteristic.startNotifications();
      status('Connected. Waiting for a measurement for '+animalId+'.');
    }catch(error){disconnect();status('Connection unavailable: '+error.message)}
  };
  el('[data-search]').onsubmit=async e=>{
    e.preventDefault();
    const product=new FormData(e.currentTarget).get('product').trim();
    const results=el('[data-results]');
    if(!product)return;
    results.textContent='Searching…';
    try{
      const url=new URL('https://api.fda.gov/animalandveterinary/event.json');
      const term=product.replace(/[^a-zA-Z0-9 -]/g,'').trim();
      if(!term)throw new Error('Enter a product name.');
      url.searchParams.set('search','drug.brand_name:"'+term+'"');
      url.searchParams.set('limit','5');
      const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
      if(response.status===404){results.textContent='No matching reports found.';return}
      if(!response.ok)throw new Error('Dataset service returned '+response.status);
      const data=await response.json();
      results.replaceChildren();
      const count=document.createElement('p');count.textContent=(data.meta?.results?.total ?? data.results.length)+' matching reports. Showing up to 5.';results.append(count);
      data.results.forEach(r=>{
        const item=document.createElement('p');
        const names=(Array.isArray(r.drug)?r.drug:[r.drug]).filter(Boolean).map(d=>d.brand_name).filter(Boolean);
        item.textContent='Report '+(r.report_id||r.unique_aer_id_number||'')+' · '+(r.original_receive_date||'Date unavailable')+' · '+names.join(', ');
        results.append(item);
      });
    }catch(error){results.textContent='Lookup unavailable: '+error.message}
  };
  el('[data-ai]').onsubmit=e=>{
    e.preventDefault();
    const endpoint=new FormData(e.currentTarget).get('endpoint');
    if(!endpoint.startsWith('https://')){el('[data-ai-status]').textContent='Use an HTTPS endpoint.';return}
    window.HerdCareAashu?.configure({endpoint,apiKey:''});
    el('[data-ai-status]').textContent='Endpoint configured for this session. Chat messages and selected animal context will be sent when you ask.';
  };
  el('[data-ai-reset]').onclick=()=>{
    window.HerdCareAashu?.configure({endpoint:'',apiKey:''});
    el('[data-ai-status]').textContent='Local record-based replies enabled.';
  };
  if (['localhost','127.0.0.1'].includes(location.hostname)) {
    fetch('/herdcare-service').then(r=>r.ok?r.json():null).then(info=>{
      if(info?.configured){
        window.HerdCareAashu?.configure({endpoint:location.origin+'/chat',apiKey:''});
        el('[data-ai-status]').textContent='Local AI service configured. Chat and selected animal context are sent to the model when you ask.';
      }
    }).catch(()=>{});
  }
  const mount=()=>{
    const nav=document.querySelector('.nav');
    if(!nav||nav.querySelector('[data-live-integrations]'))return;
    const b=document.createElement('button');b.dataset.liveIntegrations='true';
    b.innerHTML='<span>◉</span>Live integrations';b.onclick=open;nav.append(b);
  };
  const app=document.getElementById('app');
  if(app)new MutationObserver(mount).observe(app,{childList:true,subtree:true});
  mount();
  window.addEventListener('pagehide',disconnect);
})();
