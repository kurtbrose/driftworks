(function(){
    'use strict';
    var DW=/** @type {Required<import('./types').DriftworksNamespace>} */(window.Driftworks);
    /** @typedef {import('../experiments/types').Combat} Combat */
    /** @param {Combat} combat */function openingPending(combat){var mission=DW.flightMissions.resolve(combat.mode);return mission.opening.length>0&&combat.openingStep<mission.opening.length+1;}
    /** A busy channel means the previous transmission has not completed.
     * @param {Combat} combat @param {boolean} busy */
    function openingCue(combat,busy){var mission=DW.flightMissions.resolve(combat.mode);
        if (combat.enabled && mission.opening.length && combat.openingStep < mission.opening.length+1) {
            if (busy || combat.time < 1 || mission.opening.some(function(line){return !combat.enemies[line.speakerIndex];})) return null;
            if (combat.openingStep === mission.opening.length) { combat.openingStep = mission.opening.length+1;  return null; }
            var introIndex = combat.openingStep++;
            var opening=mission.opening[introIndex], introCraft = combat.enemies[opening.speakerIndex];
            return {index:introIndex,line:opening,craft:introCraft};
        }
        return null;
    }
    /** @param {Combat} combat */
    function launchRadioPending(combat) {
        var opening=DW.flightMissions.resolve(combat.mode).launchOpening;
        return !!opening && combat.launchRadioStep!==undefined && combat.launchRadioStep<=opening.radio.length;
    }

    /** @param {Combat} combat */
    function launchWeaponsHeld(combat) {
        return !!DW.flightMissions.resolve(combat.mode).launchOpening?.holdPlayerWeapons && launchRadioPending(combat);
    }

    /** Mark completion only after the last transmission leaves the channel.
     * @param {Combat} combat @param {boolean} busy */
    function launchRadioCue(combat,busy) {
        var opening=DW.flightMissions.resolve(combat.mode).launchOpening, step=combat.launchRadioStep;
        if(!opening || step===undefined || step>opening.radio.length || busy)return null;
        var cue=opening.radio[step];
        if(cue && combat.time<cue.at)return null;
        if(cue && cue.afterLoss!==undefined) {
            var casualty=combat.enemies[cue.afterLoss];
            if(!casualty || casualty.hp>0)return null;
        }
        combat.launchRadioStep=step+1;
        return cue || null;
    }

    DW.flightMissionRuntime={openingPending:openingPending,openingCue:openingCue,
        launchRadioPending:launchRadioPending,launchRadioCue:launchRadioCue,launchWeaponsHeld:launchWeaponsHeld};
}());
