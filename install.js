let promptEvent
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 promptEvent=event
})
function installPlanner(){
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return alert('This planner is already running as an app.')
 if(promptEvent){
  const event=promptEvent
  promptEvent=null
  return event.prompt()
 }
 modal.innerHTML=head('Install planner')+'<p>On iPhone or iPad, open this page in Safari and choose Share → Add to Home Screen.</p><br><p>On Android or desktop, open the Chrome or Edge menu and choose Install app or Add to Home screen. On Mac, Safari also offers File → Add to Dock on supported versions.</p><br><p>Open once online before using offline.</p>'+btn('Close','modal.close()','primary')
 modal.showModal()
}
