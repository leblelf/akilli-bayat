// Account controls use the same authenticated API as the connected mobile client.
const accountPlatformPage = platformPage;
platformPage = function(view) {
  if (view.loading || view.error || !['profile','preferences','passkeys'].includes(view.section)) return accountPlatformPage(view);
  let body='';
  if(view.section==='profile') {
    const u=view.user;
    body=`<article class="platform-record">${view.avatar?`<img class="platform-avatar" src="${esc(view.avatar.image)}" alt="${esc(tr('photo'))}">`:''}<h3>${esc(tr('photo'))}</h3><p class="platform-muted">${esc(tr('photoHint'))}</p><form class="platform-form" onsubmit="saveCitizenAvatar(event)"><label>${esc(tr('photo'))}<input name="photo" type="file" accept="image/jpeg,image/png" required></label><button class="pill-btn" type="submit">${esc(tr('save'))}</button></form>${platformButton('removePhoto','removeCitizenAvatar()',true,!u.hasAvatar)}</article>`;
    body+=`<form class="platform-form" onsubmit="saveCitizenProfile(event)">${platformField('firstName','firstName','text',u.firstName,'required minlength="2" maxlength="60" autocomplete="given-name"')}${platformField('lastName','lastName','text',u.lastName,'required minlength="2" maxlength="60" autocomplete="family-name"')}${platformField('phone','phone','tel',u.phone||'','pattern="(\\+90|0)?5[0-9]{9}" autocomplete="tel"')}${platformField('address','address','text',u.address||'','maxlength="300" autocomplete="street-address"')}<button class="pill-btn" type="submit">${esc(tr('save'))}</button></form>`;
  }
  if(view.section==='preferences') {
    const u=view.user;
    const checks=(keys,group)=>keys.map(key=>`<label class="check-label"><input type="checkbox" name="${group}.${key}" ${u[group]?.[key]?'checked':''}>${esc(tr(key))}</label>`).join('');
    body=`<p class="notice-box">${esc(tr('channelNotice'))}</p><form class="platform-form" onsubmit="saveCitizenPreferences(event)"><fieldset><legend>${esc(tr('channels'))}</legend>${checks(['email','sms','push'],'notificationChannels')}</fieldset><fieldset><legend>${esc(tr('topics'))}</legend>${checks(['requestUpdates','announcements','emergencies','agriculture','events'],'notificationPreferences')}</fieldset><button class="pill-btn" type="submit">${esc(tr('save'))}</button></form><article class="platform-record"><h3>${esc(tr('push'))}</h3><p>${esc(tr('pushNotice'))}</p>${platformButton('enablePush','enableCitizenPush()',false,!api.webSession||view.capabilities.push==='not-configured')}${platformButton('disablePush','disableCitizenPush()',true,!api.webSession)}</article>`;
  }
  if(view.section==='passkeys')body=`<p class="notice-box">${esc(tr('passkeyNotice'))}</p>${platformButton('addPasskey','addCitizenPasskey()')}<div>${view.keys.map(k=>`<article class="platform-record"><strong>${esc(k.name)}</strong><small>${esc(localeDate(k.lastUsedAt||k.createdAt))}</small><button class="pill-btn outline" data-key="${esc(k._id)}" onclick="removeCitizenPasskey(this.dataset.key)">${esc(tr('remove'))}</button></article>`).join('')||`<p>${esc(tr('empty'))}</p>`}</div>`;
  return moduleHeader(tr(view.section),'openPlatform()')+`<div class="platform-hub">${body}</div>`;
};
async function accountForm(event, operation){event.preventDefault();const button=event.target.querySelector('[type=submit]');button.disabled=true;try{await operation(new FormData(event.target));showToast(tr('confirmed'));}catch(e){showToast(e.message);}finally{button.disabled=false;}}
async function saveCitizenProfile(event){await accountForm(event,async form=>{const data=Object.fromEntries(form);if(!data.phone)delete data.phone;state.currentUser=await api.updateProfile(data);await openPlatform('profile');});}
async function saveCitizenAvatar(event){await accountForm(event,async form=>{const photo=form.get('photo');if(!photo||photo.size>3*1024*1024||!['image/jpeg','image/png'].includes(photo.type))throw new Error(tr('photoHint'));state.currentUser=await api.request('/profile/avatar',{method:'PUT',body:form});await openPlatform('profile');});}
async function removeCitizenAvatar(){if(!await citizenConfirm(tr('removePhoto'),tr('confirm'),tr('remove')))return;await platformAction(async()=>{state.currentUser=await api.request('/profile/avatar',{method:'DELETE'});await openPlatform('profile');});}
async function saveCitizenPreferences(event){await accountForm(event,async form=>{const values={notificationChannels:{},notificationPreferences:{}};for(const key of ['email','sms','push'])values.notificationChannels[key]=form.has('notificationChannels.'+key);for(const key of ['requestUpdates','announcements','emergencies','agriculture','events'])values.notificationPreferences[key]=form.has('notificationPreferences.'+key);state.currentUser=await api.updateProfile(values);await openPlatform('preferences');});}
const decodePasskey=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const encodePasskey=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function passkeyResponse(credential){const response={clientDataJSON:encodePasskey(credential.response.clientDataJSON)};for(const field of ['attestationObject','authenticatorData','signature','userHandle'])if(credential.response[field])response[field]=encodePasskey(credential.response[field]);if(credential.response.getTransports)response.transports=credential.response.getTransports();return {id:credential.id,rawId:encodePasskey(credential.rawId),type:credential.type,authenticatorAttachment:credential.authenticatorAttachment,response,clientExtensionResults:credential.getClientExtensionResults()};}
function addCitizenPasskey(){platformDialog(tr('addPasskey'),platformField('password','password','password','','required autocomplete="current-password"')+platformField('name','name','text','','required maxlength="60"'),async form=>{
  if(!window.PublicKeyCredential)throw new Error(tr('passkeyNotice'));
  await authApi('reauthenticate','POST',{password:form.get('password')});
  const data=await authApi('passkeys/register/options','POST',{}),options=data.options;
  options.challenge=decodePasskey(options.challenge);options.user.id=decodePasskey(options.user.id);options.excludeCredentials=options.excludeCredentials.map(k=>({...k,id:decodePasskey(k.id)}));
  const credential=await navigator.credentials.create({publicKey:options});if(!credential)throw new Error(tr('cancelled'));
  await authApi('passkeys/register/verify','POST',{challengeId:data.challengeId,name:form.get('name'),response:passkeyResponse(credential)});await openPlatform('passkeys');showToast(tr('confirmed'));
});}
function removeCitizenPasskey(id){platformDialog(tr('remove'),platformField('password','password','password','','required autocomplete="current-password"'),async form=>{await authApi('reauthenticate','POST',{password:form.get('password')});await authApi('passkeys/'+encodeURIComponent(id),'DELETE');await openPlatform('passkeys');});}
async function loginCitizenPasskey(button){button.disabled=true;await platformAction(async()=>{
  const remember=Boolean(document.getElementById('citizen-remember')?.checked),data=await authApi('passkeys/login/options','POST',{});
  const options={...data.options,challenge:decodePasskey(data.options.challenge)};
  if(options.allowCredentials)options.allowCredentials=options.allowCredentials.map(k=>({...k,id:decodePasskey(k.id)}));
  const credential=await navigator.credentials.get({publicKey:options});if(!credential)throw new Error(tr('cancelled'));
  const result=await authApi('passkeys/login/verify','POST',{challengeId:data.challengeId,response:passkeyResponse(credential),remember});
  const finish=async session=>{api.setTokens(session);await loadCitizenData();go('home');};
  if(result.mfaRequired)platformDialog(tr('mfa'),platformField('code','code','text','','required autocomplete="one-time-code"'),async form=>finish(await authApi('web/mfa/verify','POST',{challengeToken:result.challengeToken,code:form.get('code'),remember})));
  else await finish(result);
});button.disabled=false;}
const accountLogin=screenLogin;screenLogin=function(){return accountLogin()+(api.webSession&&window.PublicKeyCredential?`<div class="platform-hub"><button class="pill-btn outline" onclick="loginCitizenPasskey(this)">${esc(tr('passkeyLogin'))}</button></div>`:'');};
async function enableCitizenPush(){await platformAction(async()=>{
  if(!api.webSession||!('PushManager' in window)||!('serviceWorker' in navigator))throw new Error(tr('pushNotice'));
  const config=await api.request('/citizen/push/config');if(!config.configured)throw new Error(tr('provider'));
  if(await Notification.requestPermission()!=='granted')throw new Error(tr('pushPermission'));
  const worker=await navigator.serviceWorker.ready;let subscription=await worker.pushManager.getSubscription();
  if(!subscription)subscription=await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodePasskey(config.publicKey)});
  await api.request('/citizen/push/subscription',{method:'POST',body:JSON.stringify(subscription.toJSON())});
  state.currentUser=await api.updateProfile({notificationChannels:{push:true}});await openPlatform('preferences');showToast(tr('confirmed'));
});}
async function disableCitizenPush(){await platformAction(async()=>{
  if(!api.webSession||!('serviceWorker' in navigator))throw new Error(tr('pushNotice'));
  const worker=await navigator.serviceWorker.getRegistration(),subscription=await worker?.pushManager.getSubscription();
  if(subscription){await api.request('/citizen/push/subscription',{method:'DELETE',body:JSON.stringify({endpoint:subscription.endpoint})});await subscription.unsubscribe();}
  state.currentUser=await api.updateProfile({notificationChannels:{push:false}});await openPlatform('preferences');showToast(tr('confirmed'));
});}
// Preserve a notification destination across a cold start or login. Never put
// access tokens, account IDs or notification content into the URL.
let pendingCitizenInbox=location.hash==='#notifications';
if(pendingCitizenInbox)history.replaceState(null,'',location.pathname+location.search);
function visitPendingCitizenInbox(){
  if(pendingCitizenInbox&&api.hasSession()&&state.currentUser&&state.screen==='home'){
    pendingCitizenInbox=false;queueMicrotask(()=>openPlatform('notifications'));
  }
}
const accountInboxRender=render;render=function(){accountInboxRender();visitPendingCitizenInbox();};
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{
  if(event.data?.type!=='bayat-open-inbox')return;
  if(api.hasSession())openPlatform('notifications');else{pendingCitizenInbox=true;go('login');}
});
render();
