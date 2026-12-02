/** @param {Window} global */
(function (global) {
  'use strict';

  /** @typedef {import('./types').DriftworksNamespace} DriftworksNamespace */
  /** @type {DriftworksNamespace} */
  var Driftworks = (global.Driftworks = global.Driftworks || {});
  /** @type {typeof AudioContext | undefined} */
  var AudioContextCtor = global.AudioContext || global.webkitAudioContext;
  var storageKey = 'driftworks-audio-settings-v1';
  /** @type {AudioContext | null} */
  var context = null;
  /** @type {GainNode | null} */
  var master = null;
  /** @type {GainNode | null} */
  var sfxBus = null;
  /** @type {GainNode | null} */
  var musicBus = null;
  /** @type {GainNode | null} */
  var engineBus = null;
  /** @type {AudioBufferSourceNode | null} */
  var engineSource = null;
  /** @type {BiquadFilterNode | null} */
  var engineFilter = null;
  /** @type {AudioNode[]} */
  var musicNodes = [];
  /** @type {import('./engine-types').EngineVoice | null} */
  var flightVoice = null;
  var flightLoad = 0, flightBoost = 0;

  /** @type {{ sfx: boolean, music: boolean, sfxVolume: number, musicVolume: number }} */
  var settings = loadSettings();
  var lastEngineLevel = 0;
  if (!Driftworks.engineAudio || !Driftworks.audioMixer) throw new Error('Load engine-audio.js and audio-mixer.js before audio.js');
  var engine = Driftworks.engineAudio;
  var mixer = Driftworks.audioMixer.create({getMaster:function(){return settings.sfxVolume;},setMaster:setSfxVolume});
  var capitalRoot=global.document&&global.document.currentScript?new URL('../',new URL(global.document.currentScript.getAttribute('src')||'',global.document.baseURI)).href:'';
  /** @type {Partial<Record<'fire'|'hit',AudioBuffer>>} */
  var capitalBuffers={};
  /** @type {Promise<void>|null} */
  var capitalLoading=null;
  /** @type {AudioBufferSourceNode[]} */
  var capitalVoices=[];
  /** @type {AudioBuffer|null} */ var missileReloadBuffer=null;
  /** @type {Promise<void>|null} */ var missileReloadLoading=null;
  /** @type {AudioBufferSourceNode[]} */ var missileReloadVoices=[];
  function loadMissileReload(){
    if(missileReloadLoading)return missileReloadLoading;
    if(!context||!capitalRoot||!global.fetch)return Promise.resolve();
    var ctx=context,path='assets/audio/missiles/mechanical-reload.wav',assetUrl=(window.Driftworks.assetUrl);
    var url=assetUrl?assetUrl(path,capitalRoot):new URL(path,capitalRoot).href;
    missileReloadLoading=global.fetch(url).then(function(response){
      if(!response.ok)throw new Error('HTTP '+response.status);
      return response.arrayBuffer();
    }).then(function(bytes){return ctx.decodeAudioData(bytes);}).then(function(buffer){missileReloadBuffer=buffer;}).catch(function(error){console.warn('Missile reload audio unavailable',error);});
    return missileReloadLoading;
  }
  function playMissileReload(){
    if(!context||!missileReloadBuffer)return;
    var source=context.createBufferSource(),gain=context.createGain();
    source.buffer=missileReloadBuffer;gain.gain.value=.7;
    source.connect(gain).connect(mixer.channel('weapons')||sfxBus||context.destination);
    source.onended=function(){source.disconnect();gain.disconnect();var i=missileReloadVoices.indexOf(source);if(i>=0)missileReloadVoices.splice(i,1);};
    if(missileReloadVoices.length>=4){var oldest=missileReloadVoices.shift();if(oldest)oldest.stop();}
    missileReloadVoices.push(source);source.start(context.currentTime+.08);
  }
  function loadCapitalSounds(){
    if(capitalLoading)return capitalLoading;
    if(!context||!capitalRoot||!global.fetch)return Promise.resolve();
    var ctx=context;
    capitalLoading=Promise.all(['fire','hit'].map(async function(key){
      var kind=/** @type {'fire'|'hit'} */(key),file={fire:'fire',hit:'impact'}[kind];
      var path='assets/audio/capital/'+file+'.wav';
      var assetUrl=(window.Driftworks.assetUrl);
      var url=assetUrl?assetUrl(path,capitalRoot):new URL(path,capitalRoot).href;
      try{
        var response=await global.fetch(url);
        if(!response.ok)throw new Error('HTTP '+response.status);
        capitalBuffers[kind]=await ctx.decodeAudioData(await response.arrayBuffer());
      }catch(error){console.warn('Capital audio unavailable: '+file,error);}
    })).then(function(){});
    return capitalLoading;
  }
  /** @param {'fire'|'hit'} kind @param {number} level */
  function playCapitalSample(kind,level){
    if(!context||!capitalBuffers[kind])return;
    var source=context.createBufferSource(),gain=context.createGain();
    source.buffer=capitalBuffers[kind];
    gain.gain.value=level*.7;
    source.connect(gain).connect(mixer.channel(kind==='hit'?'impacts':'weapons')||sfxBus||context.destination);
    source.onended=function(){source.disconnect();gain.disconnect();var i=capitalVoices.indexOf(source);if(i>=0)capitalVoices.splice(i,1);};
    if(capitalVoices.length>=24){var oldest=capitalVoices.shift();if(oldest)oldest.stop();}
    capitalVoices.push(source);source.start();
  }
  var lastGunshot = -Infinity;
  function commsChannel() {
    if(!unlock() || !context)return null;
    var output=mixer.channel('comms');
    return output?{context:context,output:output}:null;
  }

  function loadSettings() {
    try {
      var saved = global.localStorage && global.localStorage.getItem(storageKey);
      if (saved) {
        /** @type {{ sfxVolume?: unknown, musicVolume?: unknown, sfx?: unknown, music?: unknown }} */
        var parsed = JSON.parse(saved) || {};
        var sfxVolume = volumeValue(parsed.sfxVolume, parsed.sfx === false ? 0 : 1);
        var musicVolume = volumeValue(parsed.musicVolume, parsed.music ? 1 : 0);
        return { sfx: sfxVolume > 0, music: musicVolume > 0, sfxVolume: sfxVolume, musicVolume: musicVolume };
      }
    } catch (error) {
      // Audio preferences are noncritical.
    }
    return { sfx: true, music: false, sfxVolume: 1, musicVolume: 0 };
  }

  /** @param {unknown} value @param {number} fallback @returns {number} */
  function volumeValue(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
  }

  function saveSettings() {
    try {
      if (global.localStorage) global.localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch (error) {
      // Ignore storage failures.
    }
  }

  function ensureContext() {
    if (!AudioContextCtor) return false;
    if (!context) {
      context = new AudioContextCtor();
      master = context.createGain();
      sfxBus = context.createGain();
      musicBus = context.createGain();
      engineBus = context.createGain();
      master.gain.value = 2.6; // 4x original output; channel sliders retain their 0–100% range.
      sfxBus.gain.value = settings.sfxVolume;
      musicBus.gain.value = settings.musicVolume;
      engineBus.gain.value = 0.0001;
      sfxBus.connect(master);
      musicBus.connect(master);
      engineBus.connect(sfxBus);
      mixer.attach(context,sfxBus,master,context.destination);
      startEngineNoise();
      startMusicBed();
      loadCapitalSounds();
      loadMissileReload();
    }
    return true;
  }

  function unlock() {
    if (!ensureContext() || !context) return false;
    if (context.state === 'suspended') {
      context.resume();
    }
    return true;
  }

  function status() {
    return {
      available: !!AudioContextCtor,
      unlocked: !!context && context.state === 'running',
      sfx: !!settings.sfx,
      music: !!settings.music,
      sfxVolume: settings.sfxVolume,
      musicVolume: settings.musicVolume
    };
  }

  /** @param {boolean} enabled */
  function setSfxEnabled(enabled) {
    setSfxVolume(enabled ? 1 : 0);
  }

  /** @param {number} value */
  function setSfxVolume(value) {
    settings.sfxVolume = volumeValue(value, settings.sfxVolume);
    settings.sfx = settings.sfxVolume > 0;
    saveSettings();
    if (unlock() && context && sfxBus) {
      sfxBus.gain.setTargetAtTime(settings.sfxVolume, context.currentTime, 0.015);
      if (!settings.sfx) setEngineThrust(0);
    }
  }

  /** @param {boolean} enabled */
  function setMusicEnabled(enabled) {
    setMusicVolume(enabled ? 1 : 0);
  }

  /** @param {number} value */
  function setMusicVolume(value) {
    settings.musicVolume = volumeValue(value, settings.musicVolume);
    settings.music = settings.musicVolume > 0;
    saveSettings();
    if (ensureContext() && context && musicBus) {
      musicBus.gain.setTargetAtTime(settings.musicVolume, context.currentTime, 0.08);
      unlock();
    }
  }

  /** @param {number} frequency @param {number} duration @param {number} gain @param {OscillatorType} type @param {number} [delay] @param {'weapons'|'impacts'} [channel] */
  function beep(frequency, duration, gain, type, delay, channel) {
    if (!settings.sfx || !unlock() || !context || !sfxBus) return;
    var start = context.currentTime + (delay || 0);
    var oscillator = context.createOscillator();
    var envelope = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain || 0.07, start + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(channel && mixer.channel(channel) || sfxBus);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
    return oscillator;
  }

  /** @param {number} duration @param {number} gain @param {BiquadFilterType} filterType @param {number} filterFrequency @param {number} [delay] @param {'weapons'|'impacts'} [channel] */
  function noiseBurst(duration, gain, filterType, filterFrequency, delay, channel) {
    if (!settings.sfx || !unlock() || !context || !sfxBus) return;
    var start = context.currentTime + (delay || 0);
    var source = context.createBufferSource();
    var filter = context.createBiquadFilter();
    var envelope = context.createGain();
    source.buffer = createNoiseBuffer(duration);
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(filterFrequency || 900, start);
    filter.Q.value = 1.4;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain || 0.08, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(envelope).connect(channel && mixer.channel(channel) || sfxBus);
    source.start(start);
  }

  /** @param {number} duration @returns {AudioBuffer} */
  function createNoiseBuffer(duration) {
    if (!context) throw new Error('Audio context is not initialized');
    var length = Math.max(1, Math.floor(context.sampleRate * duration));
    var buffer = context.createBuffer(1, length, context.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  var seekerCue={key:'',locked:false,wait:0};
  var seekerVoice=/** @type {{oscillator:OscillatorNode;filter:BiquadFilterNode;gain:GainNode}|null} */(null);
  function cancelSeeker(){
    if(!seekerVoice)return;var voice=seekerVoice;seekerVoice=null;
    var now=context?context.currentTime:0;voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setTargetAtTime(0,now,.002);voice.oscillator.stop(now+.012);
  }
  function seekerSignal(){
    if(!settings.sfx||!unlock()||!context){cancelSeeker();return null;}
    if(!seekerVoice){
      var oscillator=context.createOscillator(),filter=context.createBiquadFilter(),gain=context.createGain();
      oscillator.type='square';oscillator.frequency.value=920;
      filter.type='lowpass';filter.frequency.value=1900;filter.Q.value=.3;gain.gain.value=0;
      oscillator.connect(filter).connect(gain).connect(mixer.channel('weapons')||sfxBus||context.destination);
      oscillator.onended=function(){oscillator.disconnect();filter.disconnect();gain.disconnect();};oscillator.start();seekerVoice={oscillator:oscillator,filter:filter,gain:gain};
    }
    return seekerVoice;
  }
  /** Fixed-pitch instrument pulse, turning into an uninterrupted carrier on lock. @param {number} progress @param {boolean} held */
  function seekerTone(progress,held){
    var voice=seekerSignal();if(!voice||!context)return;
    var now=context.currentTime,param=voice.gain.gain;param.cancelScheduledValues(now);
    if(held){param.setTargetAtTime(.026,now,.004);return;}
    var duration=.07+.07*progress;
    param.setValueAtTime(0,now);param.linearRampToValueAtTime(.03,now+.003);param.setValueAtTime(.03,now+duration-.004);param.linearRampToValueAtTime(0,now+duration);
  }

  /** Presentation clock only: no sound feeds back into simulation lock timing.
   * @param {number} dt @param {{active:boolean;tracking:boolean;locked:boolean;progress:number;key:string}} value */
  function setMissileLock(dt,value){
    if(!value.active){cancelSeeker();seekerCue={key:'',locked:false,wait:0};return 'none';}
    if(value.key!==seekerCue.key){cancelSeeker();seekerCue={key:value.key,locked:false,wait:0};}
    var wasLocked=seekerCue.locked;seekerCue.locked=value.locked;
    if(!value.tracking){
      seekerCue.wait=0;
      cancelSeeker();if(wasLocked)return 'lost';
      return 'none';
    }
    if(value.locked){
      seekerTone(1,true);return wasLocked?'none':'confirm';
    }
    var progress=Math.max(0,Math.min(1,value.progress));seekerCue.wait-=Math.max(0,Math.min(.1,dt));
    if(seekerCue.wait<=0){seekerCue.wait=.44-.29*progress;seekerTone(progress,false);return 'tick';}
    return 'none';
  }

  function playSelect() {
    beep(880, 0.055, 0.045, 'sine');
  }

  function playMove() {
    beep(520, 0.055, 0.045, 'sine');
    beep(780, 0.07, 0.04, 'sine', 0.055);
  }

  function playInvalid() {
    if (!settings.sfx || !unlock() || !context || !sfxBus) return;
    var start = context.currentTime;
    var oscillator = context.createOscillator();
    var envelope = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(180, start);
    oscillator.frequency.exponentialRampToValueAtTime(95, start + 0.13);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(0.035, start + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
    oscillator.connect(envelope).connect(sfxBus);
    oscillator.start(start);
    oscillator.stop(start + 0.16);
  }

  function playMiningTick() {
    if (!settings.sfx || !unlock() || !context || !sfxBus) return;
    var start = context.currentTime;
    var source = context.createBufferSource();
    var lowpass = context.createBiquadFilter();
    var growl = context.createOscillator();
    var growlGain = context.createGain();
    var envelope = context.createGain();
    source.buffer = createNoiseBuffer(0.18);
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(230 + Math.random() * 70, start);
    lowpass.Q.value = 3.8;
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(58 + Math.random() * 12, start);
    growl.frequency.linearRampToValueAtTime(44 + Math.random() * 8, start + 0.18);
    growlGain.gain.setValueAtTime(0.0001, start);
    growlGain.gain.exponentialRampToValueAtTime(0.028, start + 0.012);
    growlGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(0.065, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
    source.connect(lowpass).connect(envelope).connect(sfxBus);
    growl.connect(growlGain).connect(sfxBus);
    source.start(start);
    growl.start(start);
    growl.stop(start + 0.2);
  }

  /** Dry rail release, compact mechanical impact and brief ignition crack. */
  function playMissileLaunch(){
    if(!settings.sfx||!unlock()||!context)return;
    noiseBurst(.012,.19,'highpass',2300,0,'weapons');
    noiseBurst(.045,.27,'bandpass',780,.009,'weapons');
    noiseBurst(.075,.085,'highpass',1600,.018,'weapons');
    playMissileReload();
  }

  function playGunshot() {
    if(!settings.sfx || !unlock() || !context || context.currentTime-lastGunshot<.045)return;
    lastGunshot=context.currentTime;
    noiseBurst(0.09, 0.08, 'highpass', 1200 + Math.random() * 300, 0, 'weapons');
    beep(86, 0.07, 0.04, 'sine', 0, 'weapons');
  }

  var capitalSeen=new WeakSet();
  var capitalTimes={fire:-Infinity,hit:-Infinity};
  /** Distance in metres to the actual swept leg, including fast between-frame passes.
   * @param {number[]} a @param {number[]} b @param {number[]} eye */
  function capitalDistance(a,b,eye){
    var d=b.map(function(v,i){return v-a[i];}),length=d.reduce(function(n,v){return n+v*v;},0);
    var t=length?Math.max(0,Math.min(1,d.reduce(function(n,v,i){return n+(eye[i]-a[i])*v;},0)/length)):0;
    return Math.hypot.apply(null,a.map(function(v,i){return v+d[i]*t-eye[i];}))*(Driftworks.sim?Driftworks.sim.METERS_PER_UNIT:10000/600);
  }
  /** @param {number[]} a @param {number[]} b @param {import('../experiments/types').Bolt} bolt @param {number[]|null} hit @param {boolean} heavy @param {import('../experiments/types').Pose} pose */
  function capitalRound(a,b,bolt,hit,heavy,pose){
    if(!heavy)return;
    var first=!capitalSeen.has(bolt);capitalSeen.add(bolt);
    if((bolt.region||0)!==(pose.region||0)||!settings.sfx)return;
    /** @param {'fire'|'hit'} kind @param {number} distance @param {number} range */
    function cue(kind,distance,range){
      if(distance>=range||!unlock()||!context)return;
      var now=context.currentTime;if(now-capitalTimes[kind]<(kind==='fire'?.09:.07))return;
      capitalTimes[kind]=now;
      var level=Math.pow(1-distance/range,2);
      if(!capitalBuffers[kind])return;
      if(kind==='hit')mixer.impact();
      playCapitalSample(kind,level);
    }
    if(first)cue('fire',capitalDistance(a,a,pose.eye),1800);
    if(hit)cue('hit',capitalDistance(hit,hit,pose.eye),1100);
  }

  /** @param {number} strength */
  function playImpact(strength) {
    if(!settings.sfx || !unlock() || !context)return;
    mixer.impact();
    beep(36, 0.18, 0.035 + Math.min(0.035, Math.max(0, strength || 0) * 0.01), 'sine', 0, 'impacts');
    noiseBurst(0.16, 0.055 + Math.min(0.04, (strength || 0) * 0.01), 'lowpass', 520 + Math.random() * 200, 0, 'impacts');
  }

  function playDock() {
    noiseBurst(0.08, 0.05, 'lowpass', 260);
    beep(440, 0.06, 0.025, 'sine', 0.07);
  }

  function playDelivery() {
    noiseBurst(0.08, 0.045, 'lowpass', 240);
    beep(520, 0.06, 0.035, 'sine', 0.055);
    beep(660, 0.06, 0.032, 'sine', 0.12);
    beep(880, 0.11, 0.03, 'sine', 0.185);
  }

  /** Soft spatial-transition cues use the existing SFX bus and mute/volume settings.
   * @param {'enter'|'cross'|'exit'} kind */
  function playWormhole(kind) {
    var notes=kind==='cross'?[130.81,196,261.63]:kind==='enter'?[174.61,220]:[220,174.61];
    notes.forEach(function(frequency,index){beep(frequency,.24,kind==='cross'?.035:.022,'sine',index*.09);});
  }

  function playWarning() {
    beep(420, 0.13, 0.045, 'square');
    beep(315, 0.16, 0.04, 'square', 0.18);
  }

  function startEngineNoise() {
    if (!context || !engineBus) return;
    engineSource = context.createBufferSource();
    engineSource.buffer = createNoiseBuffer(1.5);
    engineSource.loop = true;
    engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 240;
    engineFilter.Q.value = 0.7;
    engineSource.connect(engineFilter).connect(engineBus);
    engineSource.start();
  }

  /** @param {number} level */
  function setEngineThrust(level) {
    if (!context || !engineBus || !engineFilter) return;
    var clamped = settings.sfx ? Math.max(0, Math.min(1, level || 0)) : 0;
    lastEngineLevel = clamped;
    var now = context.currentTime;
    engineBus.gain.setTargetAtTime(0.0001 + clamped * 0.026, now, 0.055);
    engineFilter.frequency.setTargetAtTime(180 + clamped * 580, now, 0.08);
  }

  // Speaker envelope follows flight demand without adding controller vibration.
  /** @param {number} dt @param {number} throttle @param {boolean} boost @param {boolean} active */
  function flightFeedback(dt, throttle, boost, active) {
    var target = active ? volumeValue(throttle, 0) : 0;
    var blend = 1 - Math.exp(-Math.max(0, Math.min(.25, dt || 0)) / .065);
    flightLoad = active ? flightLoad + (target - flightLoad) * blend : 0;
    flightBoost = active ? flightBoost + ((boost ? 1 : 0) - flightBoost) * blend : 0;
    return { load: flightLoad, boost: flightBoost };
  }

  /** @param {number} dt @param {number} throttle @param {boolean} boost @param {boolean} active @param {{damage?: number; maneuver?: number; thrust?: number; acceleration?: number}} [detail] */
  function setFlightEngine(dt, throttle, boost, active, detail) {
    var feedback = flightFeedback(dt, throttle, boost, active);
    if (!context || !sfxBus) return feedback;
    if (!flightVoice && active) flightVoice = engine.create(context, mixer.channel('engine') || sfxBus, engine.load());
    if (flightVoice) flightVoice.update(dt, Object.assign({}, detail, {throttle: throttle, afterburner: boost, active: active}));
    return feedback;
  }

  function startMusicBed() {
    if (!context || !musicBus) return;
    var audioContext = context;
    var musicOutput = musicBus;
    [82.41, 123.47, 164.81].forEach(function (frequency, index) {
      var oscillator = audioContext.createOscillator();
      var gain = audioContext.createGain();
      oscillator.type = index === 0 ? 'sine' : 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.value = index === 0 ? 0.012 : 0.006;
      oscillator.connect(gain).connect(musicOutput);
      oscillator.start();
      musicNodes.push(oscillator);
    });
  }

  // Media elements preserve speech pitch while their playback clock drives the fade.
  function createOhioMusic(){return (/** @type {Required<DriftworksNamespace>} */(Driftworks)).ohioSoundtrack.create(mixer.setMusicActive,volumeValue);}

  Driftworks.audio = {
    createOhioMusic: createOhioMusic,
    getMix:mixer.get, setMix:mixer.set, setCommsActive:mixer.setCommsActive, commsChannel:commsChannel, mountMixer:mixer.mount,
    engine: engine,
    unlock: unlock,
    flightFeedback: flightFeedback,
    setFlightEngine: setFlightEngine,
    status: status,
    setSfxEnabled: setSfxEnabled,
    setMusicEnabled: setMusicEnabled,
    setSfxVolume: setSfxVolume,
    setMusicVolume: setMusicVolume,
    setMissileLock:setMissileLock,
    playSelect: playSelect,
    playMove: playMove,
    playInvalid: playInvalid,
    playMiningTick: playMiningTick,
    playMissileLaunch:playMissileLaunch,
    playGunshot: playGunshot,
    capitalRound:capitalRound,
    playImpact: playImpact,
    playDock: playDock,
    playDelivery: playDelivery,
    playWarning: playWarning,
    playWormhole: playWormhole,
    setEngineThrust: setEngineThrust,
    _test: {
      missileReloadReady:loadMissileReload, capitalReady:loadCapitalSounds, capitalDistance:capitalDistance, loadSettings: loadSettings, normalizeMix:mixer.normalize, mixLevels:mixer.levels,
      getLastEngineLevel: function () {
        return lastEngineLevel;
      }
    }
  };
})(window);
