(function () {
    'use strict';
    /** @typedef {import('../src/types').DriftworksNamespace} DriftworksNamespace */
    /** @typedef {import('./types').VoiceNumberKey} VoiceNumberKey */
    /** @typedef {import('./types').Voice} Voice */
    /** @typedef {import('./types').Cue} Cue */
    /** @typedef {import('./types').Syllable} Syllable */
    var DW = /** @type {Required<DriftworksNamespace>} */ (window.Driftworks);
    var api = DW.mumble, byId = DW.experimentDom(document);
    /** @typedef {import('./types').SpeechPlan} SpeechPlan */
    /** @typedef {import('./types').RadioNoise} RadioNoise */
    /** @typedef {ReturnType<typeof api.transmit>} Transmission */
    /** @param {string} id */
    function element(id) {
        var node = document.getElementById(id);
        if (!node) throw new Error('Missing audio bench element #' + id);
        return node;
    }
    /** @param {string} id */
    function select(id) { return /** @type {HTMLSelectElement} */ (element(id)); }
    /** @param {string} id */
    function input(id) { return /** @type {HTMLInputElement} */ (element(id)); }
    /** @param {HTMLCanvasElement} canvas */
    function painter(canvas) {
        var paint = canvas.getContext('2d');
        if (!paint) throw new Error('Audio preview requires a 2D canvas');
        return paint;
    }
    var context = /** @type {AudioContext | null} */ (null);
    var source = /** @type {AudioBufferSourceNode | null} */ (null);
    var monitor = /** @type {GainNode | null} */ (null);
    var frame = 0, generation = 0, radioTake = 0, muted = false;
    var activeTab = 'engines', rate = 22050;
    /** @type {[Exclude<VoiceNumberKey, 'pauseScale'>, string, number, number, number][]} */
    var fields = [['pitch', 'Pitch', 60, 360, 1], ['resonance', 'Vocal size / resonance', 0.5, 1.6, 0.01], ['formant1', 'F1 / vowel openness', 0.7, 1.3, 0.01], ['formant2', 'F2 / vowel color', 0.7, 1.3, 0.01], ['formant3', 'F3 / upper resonance', 0.7, 1.3, 0.01], ['brightness', 'Brightness (dark to buzzy)', 0, 1, 0.01], ['nasality', 'Nasality', 0, 1, 0.01], ['creak', 'Vocal creak', 0, 1, 0.01], ['clipping', 'Clipped vowel bursts', 0, 1, 0.01], ['contour', 'Phrase contour strength', 0, 1, 0.01], ['speed', 'Speaking rate', 0.5, 2, 0.01], ['enunciation', 'Sound retention (low = skip syllables)', 0, 1, 0.01], ['variation', 'Pitch expression', 0, 1, 0.01], ['roughness', 'Rasp', 0, 1, 0.01], ['tremor', 'Slow voice tremor', 0, 1, 0.01], ['breath', 'Breathiness', 0, 1, 0.01], ['volume', 'Volume', 0, 1, 0.01]];
    fields.forEach(function (field) {
        var row = document.createElement('div');
        row.className = 'control';
        var label = document.createElement('label');
        label.htmlFor = field[0];
        label.textContent = field[1];
        var output = document.createElement('output');
        output.id = field[0] + '-value';
        label.appendChild(output);
        var input = document.createElement('input');
        input.type = 'range';
        input.id = field[0];
        input.min = String(field[2]);
        input.max = String(field[3]);
        input.step = String(field[4]);
        input.value = String(api.defaults[field[0]]);
        input.oninput = function () {
            output.value = input.value;
        };
        output.value = input.value;
        row.append(label, input);
        byId('controls').appendChild(row);
    });
    byId('radio-effects').oninput = function () {
        byId('radio-effects-value').value = Math.round(Number(byId('radio-effects').value) * 100) + '%';
    };
    Object.keys(api.presets).forEach(function (name) {
        var option = document.createElement('option');
        option.textContent = name;
        byId('preset').appendChild(option);
    });
    byId('preset').onchange = function () {
        var settings = Object.assign({}, api.defaults, api.presets[byId('preset').value]);
        fields.forEach(function (field) {
            byId(field[0]).value = String(settings[field[0]]);
            byId(field[0]).dispatchEvent(new Event('input'));
        });
        byId('speaker').textContent = byId('preset').value;
    };
    byId('preset').value = 'Navigator';
    byId('preset').dispatchEvent(new Event('change'));
    function stop() {
        generation++;
        if (source) {
            source.onended = null;
            source.stop();
            source.disconnect();
            source = null;
        }
        cancelAnimationFrame(frame);
        byId('mouth').textContent = '━';
        byId('status').textContent = 'Ready';
        if (activeTab === 'radio') radio.clear();
    }

    function updateMonitor() {
        if (context && monitor) {
            var level = activeTab === 'radio' ? (muted ? 0 : Number(input('monitor').value) / 100) : 1;
            monitor.gain.setTargetAtTime(level, context.currentTime, .01);
        }
    }

    /** @param {Float32Array} samples */
    function waveform(samples) {
        var canvas = byId('wave'), paint = painter(canvas);
        canvas.width = Math.max(300, Math.floor(canvas.clientWidth * devicePixelRatio));
        var center = canvas.height / 2;
        paint.strokeStyle = '#a6e9ca';
        paint.beginPath();
        for (var x = 0; x < canvas.width; x++) {
            var peak = 0, lo = Math.floor(x * samples.length / canvas.width), hi = Math.floor((x + 1) * samples.length / canvas.width);
            for (var s = lo; s < hi; s++) peak = Math.max(peak, Math.abs(samples[s]));
            paint.moveTo(x, center - peak * center);
            paint.lineTo(x, center + peak * center + 1);
        }
        paint.stroke();
    }

    /** @param {SpeechPlan} plan @param {number} elapsed */
    function drawVoice(plan, elapsed) {
        var revealed = 0, active = /** @type {Cue | Syllable | null} */ (null);
        for (var event of plan.events) {
            if (event.start > elapsed) break;
            revealed = event.to;
            if (elapsed < event.start + event.duration) active = event;
        }
        byId('subtitle').textContent = plan.text.slice(0, revealed);
        byId('mouth').textContent = active && active.kind === 'syllable' ? (Math.sin(elapsed * 35) > 0 ? '●' : '▪') : '━';
    }

    /** @param {boolean} noiseOnly */
    async function play(noiseOnly) {
        stop();
        var picture = activeTab === 'radio' && !noiseOnly;
        var text = byId('text').value;
        if (!noiseOnly && !text.trim()) {
            byId('status').textContent = 'Type a line';
            return;
        }
        if (picture && !radio.ready()) {
            byId('status').textContent = 'Portrait unavailable. Wait for it to load or choose another.';
            return;
        }
        var ticket = generation;
        try {
            var Audio = window.AudioContext || window.webkitAudioContext;
            if (!Audio) throw new Error('Web Audio is unavailable in this browser.');
            if (!context) {
                context = new Audio();
                monitor = context.createGain();
                monitor.connect(context.destination);
            }
            const clock = context;
            await clock.resume();
            if (ticket !== generation) return;
            /** @type {Partial<Voice> & {seed: number}} */
            var settings = {seed: Number(byId('seed').value), emotion: byId('emotion').value};
            fields.forEach(function (field) {
                settings[field[0]] = Number(byId(field[0]).value);
            });
            var plan = noiseOnly ? null : api.analyze(text, settings);
            var pcm = plan ? api.render(plan, rate) : new Float32Array(rate * 6);
            var syllables = plan ? plan.events.filter(function (e) { return e.kind === 'syllable'; }) : [];
            var lastVoice = syllables[syllables.length - 1];
            var isRadio = picture || noiseOnly || byId('channel').value === 'radio';
            // The voice-only comparison cuts trailing silence. The portrait uses the full cue timeline.
            if (isRadio && !picture && lastVoice) {
                pcm = pcm.subarray(0, Math.ceil((lastVoice.start + Math.min(lastVoice.duration * .72, .075)) * rate));
            }
            var seed = settings.seed + (++radioTake) * 7919;
            var noise = isRadio ? api.radioNoise(pcm.length, rate, {
                seed: seed, effects: Number(byId('radio-effects').value), edgeScale: Number(select('timing').value)
            }) : null;
            var transmission = noise ? api.transmit(pcm, rate, {mode: 'radio', noise: noise, seed: seed, volume: settings.volume})
                : api.transmit(pcm, rate);
            if (activeTab === 'voice') waveform(transmission.samples);

            var buffer = clock.createBuffer(1, transmission.samples.length, rate);
            buffer.copyToChannel(new Float32Array(transmission.samples), 0);
            const playing = clock.createBufferSource();
            playing.buffer = buffer;
            if (monitor) playing.connect(monitor);
            updateMonitor();
            source = playing;
            var start = clock.currentTime + .04;
            byId('status').textContent = noiseOnly ? 'Testing radio noise' : picture ? 'Transmitting' : 'Playing';
            byId('stats').textContent = noiseOnly ? 'Channel noise and squelch. Some takes have no static bursts.'
                : syllables.length + ' syllables · ' + transmission.duration.toFixed(2) + ' s · seed ' + settings.seed;
            playing.onended = function () {
                if (source !== playing) return;
                source = null;
                playing.disconnect();
                stop();
                if (plan && !picture) byId('subtitle').textContent = plan.text;
                byId('status').textContent = 'Complete';
            };
            function animate() {
                if (!plan) return;
                var elapsed = clock.currentTime - start;
                if (picture) radio.draw(plan, transmission, noise, elapsed);
                else drawVoice(plan, elapsed - transmission.speechOffset);
                frame = requestAnimationFrame(animate);
            }
            playing.start(start);
            animate();
        } catch (error) {
            if (ticket !== generation) return;
            stop();
            byId('status').textContent = 'Audio error';
            byId('stats').textContent = String(error);
        }
    }

    function radioPreview() {
        var screen = /** @type {HTMLCanvasElement} */ (element('screen'));
        var screenPaint = painter(screen);
        var original = painter(/** @type {HTMLCanvasElement} */ (element('original')));
        var display = DW.commsDisplay.create(screen);
        var animated = document.createElement('canvas');
        var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        var status = element('radio-status'), signal = element('signal'), subtitle = element('radio-subtitle');
        var freeze = element('pause'), mute = element('audio');
        var loaded = false, requested = false, frozen = false, loadTicket = 0;
        /** @type {import('./face-blend-types').FaceRenderer | null} */
        var renderer = null;

        for (var i = 0; i < 8; i++) {
            select('portrait').appendChild(new Option('Crew ' + (i + 1), String(i)));
        }
        function load() {
            requested = true;
            loaded = false;
            var ticket = ++loadTicket, image = new Image();
            status.textContent = 'Loading portrait';
            image.onload = function () {
                if (ticket !== loadTicket) return;
                if (renderer) renderer.dispose();
                /** @type {Record<string, import('./face-blend-types').FaceSource>} */
                var poses = {};
                ['master', 'ah', 'oo', 'blink', 'smile', 'angry', 'afraid'].forEach(function (name, index) {
                    poses[name] = {image: image, rect: [index * 256, 0, 256, 256]};
                });
                poses.eh = poses.ah;
                renderer = DW.faceBlend.create(animated, poses);
                original.clearRect(0, 0, 256, 256);
                original.drawImage(image, 0, 0, 256, 256, 0, 0, 256, 256);
                loaded = true;
                status.textContent = 'Standby';
            };
            image.onerror = function () {
                if (ticket === loadTicket) status.textContent = 'Portrait load failed';
            };
            image.src = assetUrl('../assets/portraits/dogfight/runtime/portrait-' + select('portrait').value + '.png');
        }
        function clear() {
            frozen = false;
            freeze.textContent = 'Freeze picture';
            freeze.setAttribute('aria-pressed', 'false');
            screenPaint.fillStyle = '#010704';
            screenPaint.fillRect(0, 0, screen.width, screen.height);
            signal.textContent = 'No carrier';
            subtitle.textContent = '';
            if (loaded) status.textContent = 'Standby';
        }
        select('portrait').onchange = function () { stop(); load(); };
        input('monitor').oninput = updateMonitor;
        freeze.onclick = function () {
            frozen = !frozen;
            freeze.textContent = frozen ? 'Resume picture' : 'Freeze picture';
            freeze.setAttribute('aria-pressed', String(frozen));
        };
        mute.onclick = function () {
            muted = !muted;
            mute.textContent = muted ? 'Unmute audio' : 'Mute audio';
            mute.setAttribute('aria-pressed', String(muted));
            updateMonitor();
        };

        /** @param {SpeechPlan} plan @param {Transmission} transmission @param {RadioNoise | null} noise @param {number} elapsed */
        function draw(plan, transmission, noise, elapsed) {
            if (frozen || !renderer || elapsed < 0 || elapsed >= transmission.duration) return;
            var speechTime = elapsed - transmission.speechOffset;
            var cue = DW.faceBlend.speechCue(plan, speechTime);
            /** @type {import('./face-blend-types').FaceLayer[]} */
            var layers = [];
            if (!reduced) {
                if (cue.alpha > 0) layers.push({image: cue.image, shape: [48, 61, 13, 8, 20], alpha: 1});
                if (elapsed >= 2.8 && (elapsed - 2.8) % 3.4 < .14) {
                    layers.push({image: 'blink', shape: [38.5, 44.6, 7.4, 4.3, 25], alpha: 1},
                        {image: 'blink', shape: [56.5, 44.6, 7.4, 4.3, 25], alpha: 1});
                }
            }
            renderer.draw(layers);
            subtitle.textContent = plan.text.slice(0, cue.revealed);
            var phase = speechTime < 0 ? 'Acquiring' : speechTime >= plan.duration ? 'Closing channel' : 'Receiving';
            if (status.textContent !== phase) status.textContent = phase;
            var interference = display.draw(animated, noise, elapsed, plan.duration, {
                palette: select('palette').value, scanlines: Number(input('scan').value), reduced: reduced
            });
            signal.textContent = 'Signal ' + Math.round((1 - interference * .55) * 100) + '%';
        }
        return {open: function () { if (!requested) load(); }, ready: function () { return loaded; }, clear: clear, draw: draw,
            dispose: function () { loadTicket++; if (renderer) renderer.dispose(); }};
    }

    var assetUrl = /** @type {(value: string, base?: string) => string} */ (window.Driftworks.assetUrl);
    var radio = radioPreview();
    var tabs = ['engines', 'voice', 'radio'];
    /** @param {string} name */
    function activate(name) {
        if (!tabs.includes(name)) name = 'engines';
        if (name !== activeTab) {
            if (activeTab === 'engines') element('engine-stop').click();
            else stop();
            activeTab = name;
        }
        tabs.forEach(function (tab) {
            var selected = tab === name, button = element('tab-' + tab);
            button.setAttribute('aria-selected', String(selected));
            button.tabIndex = selected ? 0 : -1;
            element(tab).hidden = !selected;
        });
        if (name !== 'engines') {
            element(name + '-controls').appendChild(element('audition-controls'));
            element('channel-setting').hidden = name === 'radio';
            byId('play').textContent = name === 'radio' ? 'Transmit line' : 'Speak line';
        }
        if (name === 'radio') radio.open();
    }
    tabs.forEach(function (tab, index) {
        var button = element('tab-' + tab);
        button.onclick = function () {
            if (location.hash !== '#' + tab) history.pushState(null, '', '#' + tab);
            activate(tab);
        };
        button.onkeydown = function (event) {
            var next = index;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = tabs.length - 1;
            else return;
            event.preventDefault();
            var target = element('tab-' + tabs[next]);
            target.click();
            target.focus();
        };
    });
    function readTab() { activate(location.hash.slice(1)); }
    window.addEventListener('hashchange', readTab);
    readTab();

    byId('stop').onclick = stop;
    byId('sample').onclick = function () {
        stop();
        byId('text').value = 'Keep your cool. Meet the crew by the moon. Wait outside, scout!';
        byId('text').focus();
    };
    byId('test-radio').onclick = function () { return play(true); };
    byId('play').onclick = function () { return play(false); };
    byId('text').addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            byId('play').click();
        }
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    window.addEventListener('pagehide', function (event) {
        stop();
        if (!event.persisted) {
            radio.dispose();
            if (context) void context.close();
        }
    });
}());
