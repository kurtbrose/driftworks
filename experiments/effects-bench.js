(function () {
    'use strict';
    /** @typedef {import('./effects-bench-types').EffectsView} EffectsView */
    /** @param {string} id */
    function element(id) {
        const node = document.getElementById(id);
        if (!node) throw new Error('Missing bench control #' + id);
        return node;
    }
    /** @param {string} id */
    function button(id) { return /** @type {HTMLButtonElement} */ (element(id)); }
    const groups = [
        {id:'projectiles', views:[{id:'range', title:'Bolt range', file:'bolt-lab.html'}]},
        {id:'impacts', views:[
            {id:'hull', title:'Hull impacts in 3D', file:'hull-impact.html'},
            {id:'orbital', title:'Orbital image plates', file:'impact-lab.html'}
        ]},
        {id:'explosions', views:[{id:'blast', title:'Explosion lab', file:'explosion-lab.html'}]},
        {id:'shields', views:[
            {id:'fighter', title:'Fighter shield comparison', file:'fighter-shields.html'},
            {id:'capital', title:'Aegis shield comparison', file:'capital-shields.html'}
        ]}
    ];
    const comparison = /** @type {HTMLSelectElement} */ (element('comparison'));
    const speed = /** @type {HTMLSelectElement} */ (element('speed'));
    const timeline = /** @type {HTMLInputElement} */ (element('timeline'));
    const standalone = /** @type {HTMLAnchorElement} */ (element('standalone'));
    /** @type {HTMLIFrameElement | null} */ let frame = null;
    /** @type {EffectsView | undefined} */ let detail;
    let selected = '';
    let selection = '';
    /** @param {typeof groups[number]} group @param {string} view */
    function open(group, view) {
        const choice = group.views.find(candidate => candidate.id === view) || group.views[0];
        if (group.id === selected && choice.id === selection) return;
        selected = group.id;
        selection = choice.id;
        detail = undefined;
        speed.replaceChildren();
        element('panel').setAttribute('aria-labelledby', 'tab-' + group.id);
        for (const tab of groups) {
            const control = button('tab-' + tab.id), active = tab === group;
            control.setAttribute('aria-selected', String(active));
            control.tabIndex = active ? 0 : -1;
        }
        comparison.replaceChildren(...group.views.map(item => new Option(item.title,item.id)));
        comparison.value = choice.id;
        element('comparison-label').hidden = group.views.length < 2;
        standalone.href = choice.file;
        const next = document.createElement('iframe');
        next.title = choice.title;
        next.setAttribute('src', choice.file);
        next.addEventListener('load', function () {
            const document = next.contentDocument;
            if (frame !== next || !document) return;
            document.documentElement.classList.add('effects-embedded');
            document.querySelectorAll('a[href]').forEach(link => link.setAttribute('target','_top'));
        });
        frame = next;
        element('fixture').replaceChildren(next);
        sync();
    }
    /** @param {typeof groups[number]} group @param {string} [view] */
    function navigate(group, view) {
        const hash = '#' + group.id + (view && view !== group.views[0].id ? '/' + view : '');
        if (location.hash !== hash) history.pushState(null, '', hash);
        open(group,view || '');
    }
    function readRoute() {
        const [tab, view] = location.hash.slice(1).split('/');
        open(groups.find(group => group.id === tab) || groups[0], view || '');
    }
    for (const [index, group] of groups.entries()) {
        const control = button('tab-' + group.id);
        control.onclick = () => navigate(group);
        control.onkeydown = function (event) {
            const count = groups.length;
            const move = {ArrowLeft:(index+count-1)%count, ArrowRight:(index+1)%count, Home:0, End:count-1};
            const target = groups[move[/** @type {keyof typeof move} */ (event.key)]];
            if (!target) return;
            event.preventDefault();
            navigate(target);
            button('tab-' + target.id).focus();
        };
    }
    comparison.onchange = () => navigate(groups.find(group => group.id === selected) || groups[0],comparison.value);
    window.addEventListener('hashchange',readRoute);
    readRoute();
    button('replay').onclick = () => { detail?.replay(); sync(); };
    button('play').onclick = () => { detail?.toggle(); sync(); };
    button('camera').onclick = () => detail?.resetCamera?.();
    speed.onchange = () => {
        if (!detail?.speed) return;
        detail.speed.value = speed.value;
        detail.speed.dispatchEvent(new Event('change'));
    };
    timeline.oninput = () => {
        if (!detail?.timeline) return;
        if (detail.playing()) detail.toggle();
        detail.timeline.value = timeline.value;
        detail.timeline.dispatchEvent(new Event('input'));
        sync();
    };
    function sync() {
        const view = frame?.contentWindow?.effectsView;
        if (view !== detail) {
            detail = view;
            speed.replaceChildren(...Array.from(view?.speed?.options || [], option => new Option(option.text,option.value)));
            if (view?.timeline) {
                timeline.min = view.timeline.min;
                timeline.max = view.timeline.max;
                timeline.step = view.timeline.step;
            }
        }
        const locked = !view || !!view.busy?.();
        button('replay').disabled = button('play').disabled = speed.disabled = timeline.disabled = locked;
        button('camera').disabled = locked || !view?.resetCamera;
        const label = view?.playing() ? 'Pause' : 'Play';
        if (button('play').textContent !== label) button('play').textContent = label;
        element('speed-label').hidden = !view?.speed;
        element('timeline-label').hidden = !view?.timeline;
        if (view?.speed) speed.value = view.speed.value;
        if (view?.timeline) {
            timeline.value = view.timeline.value;
            element('elapsed').textContent = Number(timeline.value).toFixed(2) + ' s';
        }
    }
    window.setInterval(sync, 80);
}());
