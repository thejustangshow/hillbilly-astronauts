const $=s=>document.querySelector(s)
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('nav').classList.toggle('open'))
$('nav').onclick=()=>{$('nav').classList.remove('open');$('#menu').setAttribute('aria-expanded',false)}
const bios=['Wade into a crowd with a chainsaw, work up a rage and spin your way back out.','Scatter poison and call in a swarm of rats. Chemistry by trial and error.','Sneak past trouble, pick a pocket and disappear before anybody checks their wallet.','Send in a drone, jump-start the fight and bring down a thunderstorm.','Pastor Biggun calls down Holy Light and summons an Ophanim for backup.','Wield an enchanted flyswatter, trap foes in Shroom Tomb and make it rain guitars.']
;['Hillbilly','Junky','Booster','Electrician','Pastor','Hippie'].forEach((name,i)=>{
let b=document.createElement('button')
b.innerHTML='<img src="p'+i+'.webp" alt="">'+name
$('#faces').append(b)
b.onclick=()=>{for(let e of $('#faces').children)e.setAttribute('aria-pressed',e===b);$('#bio').textContent=bios[i]}
})
$('#faces button').click()
let n=0
function show(d){
n=(n+d+4)%4
$('#zoom').href=$('#shot').src='p'+(6+n)+'.webp'
$('#caption').textContent=$('#shot').alt=['Booster in the city','Rooster Arena','HASA','Abominable Snowbilly'][n]
}
$('#next').onclick=()=>show(1)
$('#prev').onclick=()=>show(-1)
show(0)
const steamURL = '' // Set to the published store URL to enable the wishlist button.
if(steamURL){const b=$('#steam');b.href=steamURL;b.className='btn outline';b.hidden=false}
function wireWTFNPlayer(video, button, status, overlay = false) {
  const playLabel = button.textContent;
  button.hidden = false;
  const showError = () => {
    status.hidden = false;
    if (overlay) button.hidden = true;
  };
  video.addEventListener('error', showError);
  video.addEventListener('playing', () => {
    status.hidden = true;
    if (overlay) button.hidden = true;
    else button.textContent = 'Pause episode';
  });
  if (!overlay) {
    video.addEventListener('pause', () => {
      button.textContent = video.ended ? 'Replay episode 01' : 'Resume episode';
    });
  }
  button.addEventListener('click', async () => {
    if (!video.paused && !video.ended) {
      video.pause();
      return;
    }
    if (!overlay) video.scrollIntoView({ block: 'nearest' });
    status.hidden = true;
    button.disabled = true;
    try {
      await video.play();
    } catch {
      button.textContent = playLabel;
      showError();
    } finally {
      button.disabled = false;
    }
  });
}

wireWTFNPlayer($('#wtfn-episode'), $('#tune'), $('#episodeStatus'));
wireWTFNPlayer($('#radioactive-video'), $('#startBand'), $('#bandStatus'), true);
document.querySelectorAll('video').forEach(v=>v.addEventListener('play',()=>document.querySelectorAll('video').forEach(other=>{if(other!==v)other.pause()})))
