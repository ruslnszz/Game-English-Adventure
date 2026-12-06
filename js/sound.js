/* Preloaded sound bank with Web Audio buffers for low-latency effects. */
const GameSound = (() => {
  const paths = {
    jump:'assets/sounds/jump.mp3', coin:'assets/sounds/coin.mp3', luckyBlock:'assets/sounds/lucky-block.mp3',
    correctAnswer:'assets/sounds/correct-answer.mp3', wrongAnswer:'assets/sounds/wrong-answer.mp3',
    playerHit:'assets/sounds/player-hit.mp3', gameOver:'assets/sounds/game-over.mp3',
    levelComplete:'assets/sounds/level-complete.mp3', backgroundMusic:'assets/sounds/background-music.mp3'
  };
  const pools = new Map(), buffers = new Map();
  let volume=.65, muted=false, musicEnabled=true, unlocked=false, audioCtx=null, decodeStarted=false;
  function applyVolume(a){a.volume=muted?0:volume;}
  function preload(){
    for(const [name,path] of Object.entries(paths)){
      if(name==='backgroundMusic') continue;
      const pool=[];
      for(let i=0;i<3;i++){
        const a=new Audio(); a.src=path; a.preload='auto'; a.volume=muted?0:volume;
        a.load(); pool.push(a);
      }
      pools.set(name,pool);
    }
  }
  async function decodeAll(){
    if(decodeStarted||!audioCtx)return; decodeStarted=true;
    await Promise.all(Object.entries(paths).filter(([n])=>n!=='backgroundMusic').map(async([name,path])=>{
      try{const response=await fetch(path);const data=await response.arrayBuffer();buffers.set(name,await audioCtx.decodeAudioData(data));}catch(_){}
    }));
  }
  function unlock(){
    unlocked=true;
    try{
      audioCtx=audioCtx||(new(window.AudioContext||window.webkitAudioContext)());
      audioCtx.resume().catch(()=>{});
      decodeAll();
    }catch(_){}
    playBackgroundMusic();
  }
  function play(name){
    if(!unlocked||muted)return;
    try{
      const buffer=buffers.get(name);
      if(buffer&&audioCtx){
        const source=audioCtx.createBufferSource(),gain=audioCtx.createGain();
        source.buffer=buffer;gain.gain.value=volume;source.connect(gain).connect(audioCtx.destination);source.start(0);return;
      }
      const pool=pools.get(name);if(!pool)return;
      let a=pool.find(x=>x.paused||x.ended)||pool[0];
      try{a.currentTime=0;}catch(_){}
      applyVolume(a);a.play().catch(()=>{});
    }catch(_){}
  }
  function playBackgroundMusic(){
    if(!unlocked||!musicEnabled||muted)return;
    try{const a=musicAudio||(musicAudio=new Audio(paths.backgroundMusic));a.loop=true;a.preload='auto';applyVolume(a);if(a.paused)a.play().catch(()=>{});}catch(_){}
  }
  let musicAudio=null;
  function stopBackgroundMusic(){try{if(musicAudio){musicAudio.pause();musicAudio.currentTime=0;}}catch(_){}}
  function setVolume(v){volume=Math.max(0,Math.min(1,Number(v)));pools.forEach(pool=>pool.forEach(applyVolume));if(musicAudio)applyVolume(musicAudio);}
  function setMuted(v){muted=!!v;pools.forEach(pool=>pool.forEach(applyVolume));if(musicAudio)applyVolume(musicAudio);if(muted)stopBackgroundMusic();else playBackgroundMusic();}
  function setMusicEnabled(v){musicEnabled=!!v;if(musicEnabled)playBackgroundMusic();else stopBackgroundMusic();}
  preload();
  return {paths,unlock,play,jump:()=>play('jump'),coin:()=>play('coin'),luckyBlock:()=>play('luckyBlock'),
    correctAnswer:()=>play('correctAnswer'),wrongAnswer:()=>play('wrongAnswer'),playerHit:()=>play('playerHit'),
    gameOver:()=>play('gameOver'),levelComplete:()=>play('levelComplete'),playBackgroundMusic,stopBackgroundMusic,
    setVolume,setMuted,setMusicEnabled,getVolume:()=>volume,isMuted:()=>muted};
})();
