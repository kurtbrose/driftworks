(function () {
    'use strict';
    /** @typedef {import('../types').Asteroid} Asteroid */
    /** @typedef {import('../../experiments/types').Batch} Batch */
    /** @typedef {import('../../experiments/types').MissionScenery} MissionScenery */
    var DW = /** @type {Required<import('../types').DriftworksNamespace>} */ (window.Driftworks);
    var assetUrl = /** @type {(value: string, base?: string) => string} */ (window.Driftworks.assetUrl);

    /** Ohio's roadside monument, in asteroid-local world units. Front faces the spawn (-Y).
     * @param {number} radius @param {HTMLImageElement} texture @param {number} [surfaceHeight] @returns {Batch[]}
     */
    function ohioSignGeometry(radius, texture, surfaceHeight) {
        var units=DW.sim.METERS_PER_UNIT, bottom=(surfaceHeight===undefined?radius*.78:surfaceHeight)*units+50, center=bottom+240;
        var groups={steel:/** @type {number[]} */([]),green:/** @type {number[]} */([]),lamps:/** @type {number[]} */([])};
        var b=DW.meshBuilder.create(groups);
        b.block('green',[0,-300,center],[552,9,242]);
        [-350,350].forEach(function(x){
            b.block('steel',[x,-280,(bottom+600)/2],[12,14,(bottom-600)/2]);
        });
        // Short outriggers carry real, tilted floodlight housings and luminous lenses.
        // Their upward face wash is baked into the sign, keeping the draw cost fixed.
        var lampBasis=[[1,0,0],[0,.8,.6],[0,-.6,.8]];
        [-350,0,350].forEach(function(x){
            b.link('steel',[x,-280,bottom-25],[x,-370,bottom-25],4);
            b.block('steel',[x,-370,bottom-18],[29,18,9],lampBasis);
            b.block('lamps',[x,-376,bottom-10],[24,14,1.5],lampBasis);
            b.block('steel',[x,-393,bottom-23],[30,3,5]);
        });
        [bottom+35,center+170].forEach(function(z){b.block('steel',[0,-278,z],[540,12,9]);});
        var batches=/** @type {Batch[]} */(Object.keys(groups).map(function(key,index){
            var vertices=groups[/** @type {keyof typeof groups} */(key)];
            for(var i=0;i<vertices.length;i+=6)for(var k=0;k<3;k++)vertices[i+k]/=units;
            return {vertices:new Float32Array(vertices),staticGeometry:true,color:/** @type {[number,number,number]} */([[.33,.37,.38],[.025,.16,.10],[1,.95,.72]][index]),finish:index===2?7:0};
        }));
        var face=/** @type {number[]} */([]);
        var corners=[[-550,bottom,0,1],[550,bottom,1,1],[550,center+240,1,0],[-550,center+240,0,0]];
        [0,1,2,0,2,3].forEach(function(i){var p=corners[i];face.push(p[0]/units,-310/units,p[1]/units,0,-1,0,p[2],p[3]);});
        batches.push({vertices:new Float32Array(face),color:[1,1,1],staticGeometry:true,texture:texture,stride:8,finish:0});
        return batches;
    }

    /** @param {MissionScenery[]} scenery @returns {(asteroid: Asteroid) => Batch[]} */
    function create(scenery) {
        var roadsideDefinition = scenery.find(function (item) { return item.kind === 'roadside'; });
        var roadside = roadsideDefinition ? DW.flightScenery.create(roadsideDefinition) : null;
        var signDefinition = scenery.find(function (item) { return item.kind === 'highway-sign'; });
        var sign = signDefinition ? new Image() : null;
        var signRadius = -1, signBatches = /** @type {Batch[]} */ ([]);
        if (sign && signDefinition) sign.src = assetUrl(signDefinition.asset);

        return function (asteroid) {
            if (sign && sign.complete && sign.naturalWidth && signRadius !== asteroid.radius) {
                var height = DW.scene3d.surfaceFrame(asteroid, [0, -.24, 1]).point[2] * asteroid.radius;
                signBatches = ohioSignGeometry(asteroid.radius, sign, height);
                signRadius = asteroid.radius;
            }
            return roadside ? signBatches.concat(roadside.render(asteroid)) : signBatches;
        };
    }

    DW.ohioScenery = { create: create, signGeometry: ohioSignGeometry };
})();
