// One small drawing for every card, in the same rounded line as the touch buttons.
const DOT = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`, RING = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, LINE = d => `<path d="${d}"/>`;
const ICONS = {
    ricochet:LINE('M3 4l6 15 5-12 6 9M20.5 10.5v5.5h-5.5'),
    double:LINE('M3 5h9c4 0 7 1.5 8 3-1 1.5-4 3-8 3H3zM3 14h9c4 0 7 1.5 8 3-1 1.5-4 3-8 3H3z'),
    explosive:LINE('M12 2l2.5 5.5L20 5l-2.5 5.5L22 13l-5.5 1.5L18 21l-6-4-6 4 1.5-6.5L2 13l4.5-2.5L4 5l5.5 2.5z')+DOT(12,12,1.8),
    quick:LINE('M20 12a8 8 0 11-2.5-5.8M20 2v5h-5M12 8v4l3 2'),
    breakfast:LINE('M12 3c5 0 4 3 7 5s2 7-1 8-3 5-7 4-6-2-7-6 0-4 2-7 3-4 6-4z')+DOT(12,12,3.3),
    reflex:LINE('M6 3h12M6 21h12M7 3c0 6 10 12 10 18M17 3c0 6-10 12-10 18M10 18h4'),
    feast:LINE('M3 12h18l-2.5 8h-13zM6 12c-1-4 3-6 4-3 1-4 5-3 5 0 2-1.5 4 1 3 3'),
    pierce:LINE('M2 12h19M16 7l5 5-5 5M9 3v5M9 16v5'),
    homing:RING(12,12,7)+LINE('M12 2v5M12 17v5M2 12h5M17 12h5')+DOT(12,12,1.8),
    lucky:LINE('M12 12C8 8 7 3 10 3s2 5 2 9c4-4 9-5 9-2s-5 2-9 2c4 4 5 9 2 9s-2-5-2-9c-4 4-9 5-9 2s5-2 9-2z'),
    pockets:LINE('M5 4h14v11c0 3-4 5-7 6-3-1-7-3-7-6zM5 9h14M12 9v4'),
    streak:LINE('M12 2c1 5 7 7 6 13-.5 4-3 6-6 6s-6-2-6-6c0-3 2-4 2.5-7 1.5 1 2 2 2 3.5C12 9 12.5 6 12 2z'),
    static:LINE('M13 2L5 14h6l-1 8 8-12h-6z'),
    slam:LINE('M12 2v11M7 9l5 5 5-5M3 20h18M5 16l-2-2M19 16l2-2'),
    cannonball:RING(15,12,6)+LINE('M2 8h5M2 12h4M2 16h5')+DOT(13,10,1.3),
    zoomies:LINE('M2 17c5 0 3-10 8-10s2 10 11 5M17 7.5l4 4.5-5 3'),
    magnet:LINE('M5 3v9a7 7 0 0014 0V3h-5v9a2 2 0 01-4 0V3zM5 8h5M14 8h5'),
    fur:LINE('M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 2 3-2M9 20l3-2 3 2'),
    spare:LINE('M12 21C5 15 3 12 3 8.5 3 4 9 3 12 7c3-4 9-3 9 1.5 0 3.5-2 6.5-9 12.5zM12 9.5v6M9 12.5h6'),
    deserter:LINE('M5 22V3M5 4c5-2 8 3 14 0v9c-6 3-9-2-14 0'),
    opener:LINE('M2.5 6c6 3 13 3 19 0-1 4-2 6-4 7l-2.5-4-3 5-3-5-2.5 4c-2-1-3-3-4-7zM6 20c4-2 8-2 12 0'),
    lastRound:LINE('M4 10h16v11H4zM3 6h18v4H3zM12 6v15M12 6C9 6 6 4 8 2.5s4 1 4 3.5c0-2.5 2-5 4-3.5S15 6 12 6z'),
    longshot:RING(12,12,2.8)+LINE('M9 11L2 7M9 13l-7 4M15 11l7-4M15 13l7 4M2 12h6M16 12h6'),
    counter:LINE('M5 3c4 5 3 13-2 18M12 3c4 5 3 13-2 18M19 3c4 5 3 13-2 18'),
    gust:LINE('M2 9h12a3 3 0 10-3-3M2 14h17a3 3 0 11-3 3M2 19h8'),
    breather:LINE('M12 3v9M12 9c-2-3-6 1-7 6s1 7 3 6 4-2 4-5M12 9c2-3 6 1 7 6s-1 7-3 6-4-2-4-5'),
    scraps:LINE('M3 12h13M6 8v8M10 7v10M14 9v6M16 12l5-5v10z'),
    panic:LINE('M12 3v11M4 4l2.5 4M20 4l-2.5 4M2 14h4M22 14h-4')+DOT(12,19,1.6),
    pistol:LINE('M2 8h19v4H11l-2 7H4l2-7H2z'),
    shotgun:LINE('M2 8h12v5H9l-3 6H3l1.5-6H2zM16 7h5v7h-5z'),
    launcher:RING(12,12,5)+LINE('M12 3l2 2 3-.5 1 3 3 1.5-1 3 1 3-3 1.5-1 3-3-.5-2 2-2-2-3 .5-1-3-3-1.5 1-3-1-3 3-1.5 1-3 3 .5z'),
    water:LINE('M12 2c4 6 7 9 7 13a7 7 0 01-14 0c0-4 3-7 7-13zM9 15a3 3 0 003 3'),
    peas:RING(6,15,3)+RING(12,11,3)+RING(18,7,3)+LINE('M3 21C12 20 20 14 22 4'),
    yarn:RING(12,11,8)+LINE('M5.5 7c5 0 10 4 12 9.5M8 4.5c5 1 9 5 11 9M4.5 12c3 0 6 2 8 6.5M12 19c2 3 6 3 9 1.5'),
    ufo:LINE('M7 11c0-8 10-8 10 0M2 13c0-3 20-3 20 0s-20 3-20 0zM8 17l-2 5M16 17l2 5M12 17v4')
};
export const ICON_IDS = Object.keys(ICONS);
export const iconMarkup = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id] ?? ICONS.feast}</svg>`;
export function perkIcon(id) { const el = document.createElement('span'); el.className = 'shot-icon'; el.innerHTML = iconMarkup(id); return el; }
