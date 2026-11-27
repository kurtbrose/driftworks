'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  let raf, audio, layers = [], source, soundNoise, pictureNoise, disposed = 0, engineStops = 0;
  const html = fs.readFileSync('experiments/audio-bench.html', 'utf8');
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Bench HTML uses unique controls');
  const ctx = {clearRect(){},fillRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
  class Element {
    constructor() {
      this.value = '';
      this.textContent = '';
      this.width = this.height = 512;
      this.clientWidth = 300;
      this.events = {};
    }
    setAttribute() {}
    appendChild(node) { node.parent = this; }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    getContext() { return ctx; }
    addEventListener(name, handler) { this.events[name] = handler; }
    dispatchEvent(event) { this['on' + event.type]?.(event); }
    click() { return this.onclick?.(); }
    focus() {}
  }
  const nodes = new Map(ids.map(id => [id, new Element()]));
  const get = id => nodes.get(id);
  for (const [id, value] of Object.entries({
    'radio-effects':'.35', monitor:'40', palette:'green', scan:'35', timing:'1', portrait:'0', seed:'17',
    emotion:'neutral', channel:'local', text:'Control, holding position.'
  })) get(id).value = value;
  get('engine-stop').onclick = () => engineStops++;
  const w = {Driftworks:{}}, lifecycle = {}, location = {hash:'#voice'};
  let resumeGate;
  class Audio {
    constructor(){audio=this;this.currentTime=0;this.destination={};}
    async resume(){await resumeGate;}
    createGain(){return {gain:{setTargetAtTime(level){audio.level=level;}},connect(){}};}
    createBuffer(channels,length,rate){return {duration:length/rate,copyToChannel(){}};}
    createBufferSource(){source={connect(){},disconnect(){},stop(){this.stopped=true;},start(t){this.started=t;},onended:null};return source;}
    async close(){this.closed=true;}
  }
  const document = {
    getElementById:id => get(id),
    createElement:() => {
      const node = new Element();
      Object.defineProperty(node,'id',{set:id => nodes.set(id,node)});
      return node;
    },
    addEventListener(){}
  };
  w.AudioContext = Audio;
  w.addEventListener = (name,fn) => {lifecycle[name]=fn;};
  const sandbox = vm.createContext({
    window:w, document, location, history:{pushState(_state,_unused,hash){location.hash=hash;}},
    Option:class {}, Event, URL, Image:class {set src(url){this.onload();}},
    Float32Array, devicePixelRatio:1, matchMedia:() => ({matches:false}),
    requestAnimationFrame:fn => {raf=fn;return 1;}, cancelAnimationFrame(){raf=null;}
  });
  document.baseURI='http://localhost:8000/experiments/audio-bench.html';
  document.currentScript={getAttribute:()=> '../src/asset-versions.js'};
  for (const file of ['src/asset-versions.js','experiments/dom.js','experiments/mumble.js','experiments/face-blend.js']) {
    vm.runInContext(fs.readFileSync(file,'utf8'),sandbox);
  }
  const DW=w.Driftworks;
  DW.faceBlend.create=()=>({draw:v=>{layers=v;},dispose(){disposed++;}});
  DW.commsDisplay={create:()=>({draw(_image,noise){pictureNoise=noise;return 0;}})};
  const transmit = DW.mumble.transmit;
  DW.mumble.transmit = (pcm,rate,options) => {soundNoise=options?.noise;return transmit(pcm,rate,options);};
  vm.runInContext(fs.readFileSync('experiments/audio-bench.js','utf8'),sandbox);

  assert.equal(get('audition-controls').parent,get('voice-controls'));
  await get('play').click();
  const clean = source;
  assert.equal(soundNoise,undefined);
  assert.equal(audio.level,1);
  get('text').value='Control, new audition line.';
  get('pitch').value='200';
  get('tab-radio').click();
  assert.ok(clean.stopped,'Changing modes stops the previous take');
  assert.equal(get('audition-controls').parent,get('radio-controls'));
  assert.equal(get('text').value,'Control, new audition line.');
  assert.equal(get('pitch').value,'200');
  assert.equal(get('channel-setting').hidden,true);

  await get('play').click();
  assert.ok(source.started > 0);
  const plan=DW.mumble.analyze(get('text').value, {seed:17,pitch:200,emotion:'neutral'});
  const syllable=plan.events.find(e=>e.kind==='syllable');
  audio.currentTime=source.started+.16+syllable.start+.025;
  raf();
  assert.ok(layers.some(l=>['ah','eh','oo'].includes(l.image)),'Mouth follows the voiced syllable');
  assert.equal(get('radio-status').textContent,'Receiving');
  assert.ok(soundNoise);
  assert.equal(pictureNoise,soundNoise,'Audio and interference share the same noise plan');
  get('audio').click();
  assert.equal(audio.level,0);
  get('pause').click();
  source.onended();
  assert.equal(get('signal').textContent,'No carrier');
  assert.equal(get('status').textContent,'Complete');
  assert.equal(raf,null,'Ending the take leaves no animation loop');

  await get('play').click();
  const previous=source;
  get('portrait').onchange();
  assert.ok(previous.stopped);
  assert.equal(disposed,1);
  let resume;
  resumeGate = new Promise(resolve=>{resume=resolve;});
  const pending=get('play').click();
  get('tab-engines').click();
  resume();
  await pending;
  assert.equal(source,previous,'A canceled audio resume cannot start a hidden take');
  assert.equal(get('radio').hidden,true);
  assert.equal(engineStops,1);
  location.hash='#voice';
  lifecycle.hashchange();
  assert.equal(engineStops,2);
  assert.equal(get('audition-controls').parent,get('voice-controls'));
  await get('test-radio').click();
  assert.equal(get('status').textContent,'Testing radio noise');
  get('stop').click();
  assert.ok(source.stopped);
  lifecycle.pagehide({persisted:false});
  assert.ok(audio.closed);
  assert.equal(disposed,2);
  console.log('PASS Audio & Comms: shared controls, voice and radio playback, synchronized interference, tab cancellation and disposal');
})().catch(error=>{console.error(error);process.exitCode=1;});
