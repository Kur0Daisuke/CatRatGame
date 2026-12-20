import * as THREE from 'three';

/**
 * Per-round skill-check setup.
 * The first round of every check (rats and the dog) parks the zone on the
 * middle of the track. Its width is the configured hit length, which is the
 * difficulty. Later rounds jitter size and position.
 * @param {object} state — host with qteMarker, qteZoneStart, qteDirection, qteRoundZoneWidth
 * @param {{ zoneWidth: number }} cfg — base zone width from QTE config
 * @param {{ centerZone?: boolean }} [options]
 */
export function initSkillQteRound(state, cfg, options = {}) {
    const base = cfg.zoneWidth;

    if (options.centerZone) {
        state.qteRoundZoneWidth = THREE.MathUtils.clamp(base, 0.08, 0.5);
        const w = state.qteRoundZoneWidth;
        state.qteDirection = 1;
        state.qteMarker = 0;
        state.qteZoneStart = 0.5 - w * 0.5;
    } else {
        const jitter = 0.68 + Math.random() * 0.82;
        state.qteRoundZoneWidth = THREE.MathUtils.clamp(base * jitter, 0.08, 0.28);
        const w = state.qteRoundZoneWidth;
        state.qteDirection = Math.random() < 0.5 ? 1 : -1;
        state.qteMarker = state.qteDirection > 0 ? 0 : 1;
        const margin = 0.34;
        const maxStart = 1 - w - 0.08;
        state.qteZoneStart = margin + Math.random() * Math.max(maxStart - margin, 0.05);
    }

    state.elapsed = 0;
    state.resolved = false;
}

export function stepSkillQteMarker(state, cfg, delta) {
    const dir = state.qteDirection ?? 1;
    state.qteMarker += cfg.speed * delta * dir;
}

export function skillQteTimedOut(state) {
    const pad = 0.012;
    const zoneEnd = state.qteZoneStart + (state.qteRoundZoneWidth ?? 0.15);
    const dir = state.qteDirection ?? 1;
    if (dir > 0) return state.qteMarker > zoneEnd + pad;
    return state.qteMarker < state.qteZoneStart - pad;
}

export function isSkillQteMarkerInZone(state) {
    const pad = 0.012;
    const w = state.qteRoundZoneWidth ?? 0.15;
    return (
        state.qteMarker >= state.qteZoneStart - pad &&
        state.qteMarker <= state.qteZoneStart + w + pad
    );
}

export function applySkillQteVisuals(state, { zoneEl, markerEl, timerFillEl, overlay, enabled = true }) {
    overlay?.classList.toggle('in-zone', enabled && isSkillQteMarkerInZone(state));
    if (!zoneEl || !markerEl || !timerFillEl) return;
    const w = state.qteRoundZoneWidth ?? 0.15;
    zoneEl.style.width = `${w * 100}%`;
    zoneEl.style.left = `${state.qteZoneStart * 100}%`;
    markerEl.style.left = `${state.qteMarker * 100}%`;
    const zoneEnd = state.qteZoneStart + w;
    const dir = state.qteDirection ?? 1;
    let remaining;
    if (dir > 0) {
        remaining = 1 - THREE.MathUtils.clamp(state.qteMarker / Math.max(zoneEnd + 0.012, 0.01), 0, 1);
    } else {
        const limit = state.qteZoneStart - 0.012;
        remaining = THREE.MathUtils.clamp((state.qteMarker - limit) / Math.max(1 - limit, 0.01), 0, 1);
    }
    timerFillEl.style.transform = `scaleX(${remaining})`;
}