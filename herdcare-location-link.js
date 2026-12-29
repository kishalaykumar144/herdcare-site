/* Manual location sharing without a peer connection or relay. */
(() => {
  const marker='herdcare-location=';
  const canonicalPath=p=>p.replace(/index\.html$/i,'').replace(/\/$/,'')+'/';
  let pending=null,generated='';
  const dialog=document.createElement('dialog');
  dialog.style.cssText='width:min(520px,94vw);max-height:90vh;overflow:auto;border:1px solid #b9cdbd;border-radius:16px;padding:22px;color:#173d2a;background:white;box-shadow:0 20px 60px #173d2a44';
  dialog.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center"><h2>Location link</h2><button class="button ghost" data-close>Close</button></div>
    <p>Share one GPS fix from your phone, or import a link on the receiving device. Send a new link for each update.</p>
    <section style="border-top:1px solid #dce5dc;padding:12px 0">
      <h3>Share this device’s location</h3>
      <p>Location links contain precise coordinates. Anyone with the link can read them. Share privately with a trusted recipient.</p>
      <button class="button primary" data-get>Get my current location</button>
      <label class="form" style="margin-top:8px">Generated link<textarea data-link readonly placeholder="Get location first"></textarea></label>
      <div class="gps-buttons" style="margin-top:8px"><button class="button primary" data-share disabled>Share link</button><button class="button ghost" data-copy disabled>Copy link</button></div>
    </section>
    <section style="border-top:1px solid #dce5dc;padding:12px 0">
      <h3>Import a location</h3>
      <label class="form">Paste a HerdCare location link<textarea data-import placeholder="Paste link here"></textarea></label>
      <button class="button ghost" data-preview>Preview location</button>
      <p data-preview-text></p>
      <button class="button primary" data-apply disabled>Add fix to movement history</button>
    </section>
    <p data-status role="status"></p>`;
  document.body.append(dialog);
  const el=q=>dialog.querySelector(q);
  const status=t=>{el('[data-status]').textContent=t};
  const open=()=>{dialog.showModal()};
  const parse=input=>{
    let url;try{url=new URL(input.trim())}catch{throw new Error('Paste a complete HerdCare location link.')}
    if(url.origin!==location.origin||canonicalPath(url.pathname)!==canonicalPath(location.pathname)||!url.hash.startsWith('#'+marker))throw new Error('This is not a location link for this HerdCare page.');
    let fix;try{fix=JSON.parse(decodeURIComponent(url.hash.slice(marker.length+1)))}catch{throw new Error('The location link could not be read.')}
    if(fix.v!==1||typeof fix.lat!=='number'||typeof fix.lon!=='number'||!Number.isFinite(fix.lat)||!Number.isFinite(fix.lon)||Math.abs(fix.lat)>90||Math.abs(fix.lon)>180||!Number.isFinite(fix.at)||fix.at<=0||fix.at>Date.now()+300000)throw new Error('The location or timestamp is invalid.');
    return fix;
  };
  el('[data-close]').onclick=()=>dialog.close();
  el('[data-get]').onclick=()=>{
    if(!navigator.geolocation){status('Geolocation is unavailable in this browser.');return}
    status('Requesting location permission…');
    navigator.geolocation.getCurrentPosition(p=>{
      const fix={v:1,lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,at:p.timestamp||Date.now()};
      generated=location.origin+location.pathname+'#'+marker+encodeURIComponent(JSON.stringify(fix));
      el('[data-link]').value=generated;el('[data-share]').disabled=false;el('[data-copy]').disabled=false;
      status('Location link ready. Choose Share link or Copy link.');
    },e=>status('Location unavailable: '+e.message),{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  };
  el('[data-share]').onclick=async()=>{
    if(!generated)return;
    if(navigator.share){try{await navigator.share({title:'HerdCare location',url:generated});status('Sharing menu completed.')}catch(e){if(e.name!=='AbortError')status('Sharing unavailable. Use Copy link.')}}
    else status('Use Copy link to share through your preferred app.');
  };
  el('[data-copy]').onclick=async()=>{
    if(!generated)return;
    try{await navigator.clipboard.writeText(generated);status('Link copied.')}catch{el('[data-link]').focus();el('[data-link]').select();status('Link selected. Copy it manually.')}
  };
  const preview=fix=>{
    pending=fix;
    el('[data-import]').value=location.origin+location.pathname+'#'+marker+encodeURIComponent(JSON.stringify(fix));
    el('[data-preview-text]').textContent=fix.lat.toFixed(6)+', '+fix.lon.toFixed(6)+' · '+new Date(fix.at).toLocaleString()+
      (Number.isFinite(fix.accuracy)?' · accuracy '+Math.round(fix.accuracy)+' m':'');
    el('[data-apply]').disabled=false;
    status('Review the fix before adding it.');
  };
  el('[data-import]').oninput=()=>{pending=null;el('[data-apply]').disabled=true;el('[data-preview-text]').textContent=''};
  el('[data-preview]').onclick=()=>{
    try{preview(parse(el('[data-import]').value))}catch(e){pending=null;el('[data-apply]').disabled=true;status(e.message)}
  };
  el('[data-apply]').onclick=()=>{
    if(!pending)return;
    if(!window.HerdCareGPS?.hasCenter()){status('Set the fixed centre in GPS tracker first, then reopen this dialog.');return}
    document.querySelector('[data-gps-page]')?.click();
    if(!window.HerdCareGPS.ingestPosition(pending,'shared')){status('This fix is older than or equal to the latest saved fix.');return}
    pending=null;el('[data-apply]').disabled=true;status('Fix added. View movement analysis in GPS tracker.');dialog.close();
  };
  window.HerdCareShare={open};
  if(location.hash.startsWith('#'+marker)){
    const initial=location.href;
    try{
      const fix=parse(initial);
      try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
      open();preview(fix);
    }catch(e){open();status(e.message)}
  }
})();
