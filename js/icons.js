/* Food pictures and small symbols, drawn for OvenJam. 48 x 48, outline colour comes from --ink of the tile. */
window.Icons = (() => {
  const P = {
    bird: '<path d="M7 38h34" /><path d="M9 34c-3-9 4-19 15-19s18 8 15 19z" fill="#e9a24e"/><path d="M30 21c5-6 10-3 9 2s-6 8-10 6" fill="#f3bd72"/><path d="M38 19l3-5m-2 1l4 1" /><path d="M15 26c1-4 5-6 9-6" stroke="#fff3d6"/>',
    joint: '<path d="M34 15l5-5m-1 5a3 3 0 1 0 4-5 3 3 0 1 0-6-1" fill="#fff3d6"/><path d="M9 33C4 25 12 12 24 11c9-1 14 6 11 14-4 11-20 18-26 8z" fill="#c9603f"/><path d="M14 30c-2-6 4-13 11-14" stroke="#ffd9b0"/><circle cx="24" cy="26" r="4" fill="#ffd9b0"/>',
    potato: '<path d="M6 30c-1-8 6-13 12-11s8 8 5 14-15 7-17-3z" fill="#ffe39a"/><path d="M22 23c1-8 9-12 15-8s6 13 1 18-17 0-16-10z" fill="#f2b83c"/><path d="M12 28h.1M16 25h.1M30 21h.1M35 26h.1M29 29h.1" stroke-width="3.4"/>',
    carrot: '<path d="M29 18c4 4 2 9-3 12L9 41c-2 1-4-1-3-3l11-17c3-5 8-7 12-3z" fill="#ff7d1a"/><path d="M29 18c0-6 3-11 8-12 0 5-2 9-6 11 4-3 8-4 12-2-3 4-9 6-14 3z" fill="#7dbb3c"/><path d="M18 23l4 4M13 30l4 4"/>',
    pie: '<path d="M8 25h32l-4 13H12z" fill="#f0c27a"/><path d="M5 25c0-3 3-3 4-5s4-4 7-3 4-3 8-3 5 3 8 3 6 0 7 3 4 2 4 5z" fill="#c4543f"/><path d="M14 25l6-9M24 25l2-11M33 25l-4-9" stroke="#ffe0a3"/><path d="M16 38l-2-13M24 38V25M32 38l2-13" stroke-width="1.8"/>',
    casserole: '<path d="M8 22h32v9c0 5-3 8-8 8H16c-5 0-8-3-8-8z" fill="#e5533c"/><path d="M8 26H4m36 0h4"/><path d="M10 22c0-5 6-8 14-8s14 3 14 8z" fill="#ffd36b"/><path d="M24 14v-3"/><path d="M17 19h.1M23 18h.1M30 19h.1" stroke-width="3.2"/>',
    greens: '<path d="M21 28h7l-1 13h-5z" fill="#cfe08a"/><path d="M10 25c-5-4-2-11 4-10 1-6 10-8 13-3 5-3 11 1 9 6 5 2 4 9-1 10-8 3-19 2-25-3z" fill="#5fa03a"/><path d="M18 20c2-2 4-2 6 0m4-2c2-1 4 0 5 2" stroke="#d9eda0"/>',
    tray: '<path d="M5 20h38l-3 16H8z" fill="#8f969c"/><path d="M9 20h30l-2 12H11z" fill="#4a4f55"/><circle cx="17" cy="25" r="3.6" fill="#ff8a2a"/><circle cx="26" cy="27" r="3.6" fill="#ff8a2a"/><circle cx="33" cy="24" r="3" fill="#ffb44d"/>',
    bread: '<path d="M7 24c-3-7 4-13 17-13s20 6 17 13v13H7z" fill="#e8a65a"/><path d="M15 16l3 6M23 14l2 7M31 15l2 6" stroke="#fff0cf"/>',
    fish: '<path d="M6 25c6-10 20-12 28-2l7-7c2 5 2 13 0 18l-7-7c-8 9-22 8-28-2z" fill="#ffb39c"/><path d="M13 23h.1" stroke-width="4"/><path d="M20 19c2 4 2 8 0 12M27 20c1 3 1 6 0 9"/>',
    cake: '<path d="M8 24h32v14H8z" fill="#7a4632"/><path d="M8 31h32" stroke="#ffdfc0" stroke-width="3"/><path d="M8 25c0-6 7-8 16-8s16 2 16 8c0 4-4 4-5 1-1 5-6 5-7 0-1 4-6 4-7 0-1 5-6 4-7 0-1 3-6 3-6-1z" fill="#ffe9d2"/><circle cx="24" cy="13" r="3.4" fill="#e23b4e"/>',
    pizza: '<path d="M24 42L8 15c9-7 23-7 32 0z" fill="#ffcf5c"/><path d="M6 17C15 8 33 8 42 17l-3 4c-8-7-22-7-30 0z" fill="#dd9444"/><circle cx="20" cy="24" r="3.4" fill="#d43d2f"/><circle cx="29" cy="25" r="3.4" fill="#d43d2f"/><circle cx="24" cy="33" r="2.8" fill="#d43d2f"/>',
    muffin: '<path d="M12 26h24l-3 14H15z" fill="#f3e1c0"/><path d="M8 25c-1-4 3-5 4-8s5-7 12-7 10 3 12 7 5 4 4 8c-1 3-31 3-32 0z" fill="#d98d43"/><path d="M19 27l1 13M29 27l-1 13" stroke-width="1.8"/><path d="M18 18h.1M25 15h.1M30 20h.1" stroke-width="3.2"/>',
    dish: '<path d="M6 33h36c0 4-3 6-6 6H12c-3 0-6-2-6-6z" fill="#fff3d6"/><path d="M9 33c0-10 6-17 15-17s15 7 15 17z" fill="#ffd36b"/><circle cx="24" cy="13" r="3" fill="#fff3d6"/><path d="M15 28c1-4 3-6 7-7" stroke="#fffaf0"/>'
  };
  const S = {
    pin: '<path d="M9 3h6l-1 7 4 4H6l4-4z"/><path d="M12 14v7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>',
    redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -3)"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 10l4 4M21 10l-4 4"/>',
    moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>', flame: '<path d="M12 3c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z"/>', bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>', copy: '<path d="M8 8h11v12H8z"/><path d="M5 16V4h11"/>'
  };
  const words = [['bird', /turkey|chicken|duck|goose|hen|bird/i], ['joint', /lamb|beef|pork|ham|joint|roast beef|leg|rib|brisket|pot roast/i], ['fish', /fish|salmon|cod|trout/i], ['pizza', /pizza|flatbread/i], ['muffin', /muffin|yorkshire|cupcake|popover/i], ['cake', /cake|brownie|cheesecake/i], ['pie', /pie|crumble|tart|cobbler|quiche|crisp/i], ['bread', /bread|roll|bun|loaf|biscuit|stollen/i], ['potato', /potato|spud|chips|fries/i], ['carrot', /carrot|parsnip|squash|pumpkin/i], ['greens', /broccoli|sprout|green|asparagus|bean|kale|cauliflower/i], ['casserole', /casserole|gratin|lasagn|stuffing|bake|cabbage|mac/i], ['tray', /tray|traybake|veg|pepper|onion/i]];
  return {
    food: Object.keys(P),
    pic: (k, cls = '') => `<svg class="pic ${cls}" viewBox="0 0 48 48" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || P.dish}</svg>`,
    sym: k => `<svg class="sym" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S[k]}</svg>`,
    guess: name => (words.find(w => w[1].test(name)) || [])[0]
  };
})();
