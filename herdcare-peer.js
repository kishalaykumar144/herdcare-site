/* Consensual, one-session phone location sharing over a WebRTC data channel. */
(() => {
  let peer=null,channel=null,watch=null,role='',generation=0;
  const dialog=document.createElement('dialog');
  dialog.style.cssText='width:min(540px,94vw);max-height:90vh;overflow:auto;border:1px solid #b9cdbd;border-radius:16px;padding:22px;color:#173d2a;background:white;box-shadow:0 20px 60px #173d2a44';
  dialog.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center"><h2>Pair another phone</h2><button type="button" class="button ghost" data-close>Close</button></div>
    <p>Use this page on both devices. Pairing uses an internet connection. The phone must explicitly start location sharing. A Bluetooth connection is not required.</p>
    <p class="small-note">Pairing contacts Google's public STUN service to establish a connection. Share pairing text privately with the other device. The receiver stores up to 100 location fixes in its browser. Keep both pages open.</p>
    <section style="border-top:1px solid #dce5dc;padding:12px 0">
      <h3>1. On the receiving device</h3>
      <p>Set the fixed centre in GPS tracker first. Create an offer and send the pairing text to the phone.</p>
      <button class="button primary" data-offer>Create receiver offer</button>
    </section>
    <section style="border-top:1px solid #dce5dc;padding:12px 0">
      <h3>2. On the phone being tracked</h3>
      <p>Paste the receiver offer and create an answer. Send the answer back to the receiver.</p>
      <button class="button ghost" data-answer>Accept offer and create answer</button>
    </section>
    <label class="form">Pairing text<textarea data-signal rows="5" placeholder="Paste an offer or answer here, or copy generated text"></textarea></label>
    <div class="gps-buttons" style="margin-top:8px"><button class="button ghost" data-copy>Copy text</button><button class="button primary" data-finish>Connect receiver with answer</button></div>
    <section style="border-top:1px solid #dce5dc;padding:12px 0;margin-top:12px">
      <h3>Location sharing</h3>
      <button class="button primary" data-share>Start sharing this phone’s location</button>
      <button class="button ghost" data-stop>Disconnect and stop</button>
      <p data-status role="status">Not connected</p>
    </section>`;
  document.body.append(dialog);
  const indicator=document.createElement('button');
  indicator.className='button primary';
  indicator.style.cssText='display:none;position:fixed;right:14px;top:14px;z-index:10000';
  indicator.textContent='Sharing phone location · Stop';
  indicator.onclick=()=>close();
  document.body.append(indicator);
  const el=q=>dialog.querySelector(q);
  const status=t=>{el('[data-status]').textContent=t};
  const stopWatch=()=>{if(watch!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;indicator.style.display='none'};
  const close=()=>{
    generation++;
    stopWatch();
    if(channel){channel.onclose=null;channel.close();channel=null}
    if(peer){peer.close();peer=null}
    role='';status('Disconnected');
  };
  const setup=nextRole=>{
    close();role=nextRole;
    if(!window.RTCPeerConnection)throw new Error('WebRTC is unavailable in this browser');
    peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    peer.onconnectionstatechange=()=>{if(peer?.connectionState==='failed'){stopWatch();status('Connection failed. Pair again on both devices.')}};
    peer.ondatachannel=e=>bind(e.channel);
  };
  const bind=c=>{
    channel=c;
    c.onopen=()=>status(role==='sender'?'Connected. Start sharing when ready.':'Connected. Waiting for the phone to share location.');
    c.onclose=()=>{stopWatch();status('Peer disconnected. Pair again to reconnect.')};
    c.onmessage=e=>{
      if(role!=='receiver'||typeof e.data!=='string'||e.data.length>1000)return;
      try{
        const fix=JSON.parse(e.data);
        if(typeof fix.lat!=='number'||typeof fix.lon!=='number'||!Number.isFinite(fix.lat)||!Number.isFinite(fix.lon)||Math.abs(fix.lat)>90||Math.abs(fix.lon)>180)return;
        if(window.HerdCareGPS?.ingestPosition(fix))status('Receiving phone location at '+new Date().toLocaleTimeString()+'. View GPS tracker for movement analysis.');
      }catch{status('An invalid location update was ignored.')}
    };
  };
  const localSignal=async description=>{
    const current=peer;
    await current.setLocalDescription(description);
    if(current.iceGatheringState!=='complete')await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{current.removeEventListener('icegatheringstatechange',done);reject(new Error('Network discovery timed out. Try pairing again.'))},20000);
      const done=()=>{if(current.iceGatheringState==='complete'){clearTimeout(timeout);current.removeEventListener('icegatheringstatechange',done);resolve()}};
      current.addEventListener('icegatheringstatechange',done);done();
    });
    if(current!==peer)throw new Error('Pairing was stopped');
    el('[data-signal]').value=JSON.stringify(current.localDescription);
  };
  const signal=type=>{
    let value;try{value=JSON.parse(el('[data-signal]').value)}catch{throw new Error('Paste valid pairing text first')}
    if(value.type!==type||typeof value.sdp!=='string'||value.sdp.length>100000)throw new Error('Expected a '+type);
    return value;
  };
  const run=fn=>async()=>{try{await fn()}catch(error){close();status(error.message)}};
  el('[data-offer]').onclick=run(async()=>{
    if(!window.HerdCareGPS?.hasCenter()){status('Set the fixed centre in GPS tracker first.');return}
    window.HerdCareGPS.prepareRemote();
    setup('receiver');bind(peer.createDataChannel('herdcare-location'));
    status('Preparing offer…');await localSignal(await peer.createOffer());
    status('Offer ready. Copy it to the phone.');
  });
  el('[data-answer]').onclick=run(async()=>{
    const offer=signal('offer');setup('sender');
    await peer.setRemoteDescription(offer);status('Preparing answer…');
    await localSignal(await peer.createAnswer());status('Answer ready. Copy it back to the receiver.');
  });
  el('[data-finish]').onclick=run(async()=>{
    if(!peer||role!=='receiver')throw new Error('Create a receiver offer first');
    await peer.setRemoteDescription(signal('answer'));status('Connecting…');
  });
  el('[data-share]').onclick=()=>{
    if(role!=='sender'||channel?.readyState!=='open'){status('Connect the phone first.');return}
    if(!navigator.geolocation){status('Location is unavailable in this browser.');return}
    stopWatch();status('Requesting location permission…');
    indicator.style.display='block';
    watch=navigator.geolocation.watchPosition(p=>{
      if(channel?.readyState!=='open'){stopWatch();status('Disconnected. Location sharing stopped.');return}
      channel.send(JSON.stringify({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy}));
      status('Sharing location · '+new Date().toLocaleTimeString());
    },error=>{stopWatch();status('Location unavailable: '+error.message)},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  };
  el('[data-copy]').onclick=async()=>{
    const field=el('[data-signal]');field.focus();field.select();
    try{await navigator.clipboard.writeText(field.value);status('Pairing text copied.')}catch{status('Text selected. Copy it using your device’s copy command.')}
  };
  el('[data-stop]').onclick=close;
  el('[data-close]').onclick=()=>dialog.close();
  window.addEventListener('pagehide',close);
  window.HerdCarePeer={open(){dialog.showModal()},disconnect:close};
})();
