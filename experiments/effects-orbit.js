(function () {
    'use strict';
    /** @type {NonNullable<Window['effectsOrbit']>} */
    window.effectsOrbit = function (host, defaults) {
        var {yaw, pitch, distance} = defaults;
        /** @type {{id:number,x:number,y:number} | null} */ var drag = null;
        host.addEventListener('pointerdown', function (event) {
            if (event.button !== 0 || drag) return;
            drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
            host.setPointerCapture(event.pointerId);
        });
        host.addEventListener('pointermove', function (event) {
            if (!drag || drag.id !== event.pointerId) return;
            yaw -= (event.clientX - drag.x) * .008;
            pitch = Math.max(-1.2, Math.min(1.2, pitch + (event.clientY - drag.y) * .008));
            drag.x = event.clientX;
            drag.y = event.clientY;
        });
        host.addEventListener('lostpointercapture', function (event) {
            if (drag?.id === event.pointerId) drag = null;
        });
        host.addEventListener('wheel', function (event) {
            event.preventDefault();
            distance = Math.max(defaults.minDistance, Math.min(defaults.maxDistance, distance * Math.exp(event.deltaY * .001)));
        }, {passive:false});
        return {
            pose: function () { return {yaw:yaw,pitch:pitch,distance:distance}; },
            reset: function () { ({yaw,pitch,distance} = defaults); }
        };
    };
}());
