/* Browser test. Needs Google Chrome and playwright-core:  npm i --no-save playwright-core && node test/browser.test.js
 * PLAYWRIGHT_CORE can point to an existing copy. Runs at computer and phone size from the file itself, without a server. */
const assert = require('assert'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const url = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }); let n = 0;
  const ok = name => { n++; console.log('ok   ' + name); };
  for (const [label, w, h, touch] of [['computer', 1440, 900, false], ['phone', 390, 844, true], ['small phone', 360, 740, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, locale: 'en-GB' }), p = await ctx.newPage(), errors = [], requests = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) requests.push(r.url()); });
    await p.goto(url); await p.waitForTimeout(500);
    const T = s => `${label}: ${s}`, stamp = () => p.locator('#ticket .stamp').innerText();
    assert.equal(await stamp(), 'It all fits'); assert.equal(await p.locator('.tile').count(), 4);
    assert.ok(/example/.test(await p.locator('#exampleNote').innerText())); ok(T('opens with a labelled example that fits'));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok(T('no sideways scrolling'));

    // drag the potatoes into the chicken: clash appears while the button is still down
    const start = () => p.evaluate(() => Object.fromEntries(S.dishes.map(d => [d.name, d.start]))), a = await start();
    const tile = p.locator('.tile[data-id=s1]'); await tile.scrollIntoViewIfNeeded(); if (label !== 'computer') await p.evaluate(() => scrollBy(0, 150)); await p.waitForTimeout(150);
    const r = await tile.boundingBox(), px = await p.evaluate(() => G.px), v = label !== 'computer', x = r.x + r.width / 2, y = r.y + r.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(v ? x : x - 60 * px, v ? y - 60 * px : y, { steps: 12 });
    assert.ok(/jam/.test(await stamp())); assert.ok(await p.locator('.heatclash').count()); await p.mouse.up();
    assert.equal((await start())['Roast potatoes'], a['Roast potatoes'] - 60); ok(T('dragging moves the start time and shows the clash live'));
    assert.ok((await p.locator('#ticket .why').innerText()).includes('Roast potatoes'));
    await p.locator(label === 'computer' ? '#ticket [data-act=fix]' : '#bar [data-act=fix]').click(); await p.waitForTimeout(200);
    assert.equal(await stamp(), 'It all fits'); ok(T('Un-jam it repairs the plan'));
    await p.locator('#undo').click(); assert.ok(/jam/.test(await stamp())); await p.locator('#undo').click(); assert.deepEqual(await start(), a); ok(T('undo'));

    // keyboard
    await p.locator('.tile[data-id=s2]').focus(); await p.keyboard.press(v ? 'ArrowUp' : 'ArrowLeft'); assert.equal((await start())['Honey carrots'], a['Honey carrots'] - 5); ok(T('arrow keys move a block'));

    // serving time moves everything
    await p.locator('#serve').fill('7.30 pm'); await p.keyboard.press('Enter'); assert.equal((await start())['Roast chicken'], a['Roast chicken'] + 30); assert.equal(await p.locator('#serve').inputValue(), '19:30'); ok(T('a new serving time moves every start'));
    await p.locator('#serve').fill('dinner'); await p.keyboard.press('Enter'); assert.equal(await p.locator('#serve').inputValue(), '19:30'); ok(T('nonsense in the time field is refused'));

    // units there and back do not change the numbers
    const nums = () => p.evaluate(() => JSON.stringify(view().map(d => [d.temp, d.lo, d.hi]))), before = await nums();
    await p.locator('[data-unit=F]').click(); assert.notEqual(await nums(), before); await p.locator('[data-unit=C]').click(); assert.equal(await nums(), before); ok(T('Fahrenheit and back'));

    // saved
    const kept = await start(); await p.reload(); await p.waitForTimeout(400); assert.deepEqual(await start(), kept); ok(T('kept after a reload'));

    // impossible menu
    await p.locator('[data-menu=impossible]').click(); assert.equal(await stamp(), 'Won\'t fit'); assert.ok((await p.locator('#ticket').innerText()).includes('can never share'));
    await p.locator('[data-idea="0"]').click(); await p.waitForTimeout(200); assert.equal(await stamp(), 'It all fits'); ok(T('impossible menu says why, and its first idea works'));

    // add, edit, remove
    await p.locator('.addcard').click(); await p.keyboard.type('Bread rolls'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => S.dishes.at(-1).name + S.dishes.at(-1).icon), 'Bread rollsbread');
    const card = p.locator('.card').last(); await card.locator('[data-f=mins]').fill('25'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => S.dishes.at(-1).mins), 25);
    await card.locator('[data-f=lo]').fill('999'); await p.keyboard.press('Enter'); assert.ok(await p.evaluate(() => { const d = S.dishes.at(-1); return d.lo <= d.temp && d.temp <= d.hi; }));
    await card.locator('[data-del]').click(); assert.equal(await p.locator('.card').count(), 3); ok(T('add, edit and remove a dish'));
    await p.locator('#clear').click(); assert.ok(await p.locator('#empty').isVisible()); await p.locator('#toast button').click(); assert.equal(await p.locator('.card').count(), 3); ok(T('empty oven and undo'));

    // cook mode, practice: 15 minutes late moves the later steps
    await p.locator('[data-menu=sunday]').click(); await p.waitForTimeout(400); await p.locator(label === 'computer' ? '#ticket [data-act=cook]' : '#bar [data-act=cook]').click(); await p.locator('[data-c=practice]').click();
    for (let i = 0; i < 2; i++) { await p.locator('[data-c=jump]').click(); await p.locator('[data-c=done]').click(); }
    const c0 = await p.evaluate(() => JSON.stringify(Cook.state)); await p.locator('[data-late="15"]').click(); const c1 = await p.evaluate(() => Cook.state), c = JSON.parse(c0);
    c.dishes.forEach((d, i) => assert.equal(c1.dishes[i].start, d.start + (d.name === 'Roast chicken' ? 0 : 15))); assert.equal(c1.o.serve, c.o.serve + 15); ok(T('running 15 minutes late moves what is not in yet'));
    await p.locator('#toast button').click(); assert.equal(await p.evaluate(() => Cook.state.o.serve), c.o.serve);
    for (let i = 0; i < 12 && !(await p.locator('.end').count()); i++) { await p.locator('[data-c=jump]').click(); await p.locator('[data-c=done]').click(); }
    assert.ok(await p.locator('.end').isVisible()); await p.locator('[data-c=close]').click(); ok(T('practice run reaches dinner'));

    // fridge sheet
    await p.locator('#ticket [data-act=sheet]').click(); assert.ok((await p.locator('#sheet').innerText()).includes('Roast chicken in, bottom shelf')); await p.locator('#sheetClose').click(); ok(T('fridge sheet'));
    assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'sheet'); ok(T('closing the sheet puts the focus back'));

    // a very long dish: labels must not pile up, and the day is named
    await p.locator('[data-menu=sunday]').click(); await p.evaluate(() => edit('s0', 'mins', '1200')); await p.waitForTimeout(600);
    const piled = sel => p.evaluate(q => { const r = [...document.querySelectorAll(q)].filter(e => e.offsetParent).map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return r.some((a, i) => r.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1)); }, sel);
    assert.equal(await piled('#stage .when, #stage .serve b'), false);
    if (v) assert.ok(await p.evaluate(() => document.querySelector('.serve b').getBoundingClientRect().bottom <= document.getElementById('window').getBoundingClientRect().bottom));
    assert.ok(/the next day/.test(await p.locator('#ticket').innerText()) && /the day before/.test(await p.locator('#ticket').innerText()));
    await p.locator('[data-idea="1"]').click(); assert.ok(/day before/.test(await p.locator('#fromLabel').innerText()));
    await p.evaluate(() => openSheet()); assert.equal(await piled('#sheet .plan em'), false); assert.ok(/day before/.test(await p.locator('#sheet').innerText())); await p.locator('#sheetClose').click(); ok(T('a 20 hour dish: readable time labels and named days'));

    // the Undo in the message belongs to one change only
    await p.locator('.card [data-del]').first().click(); assert.ok(await p.locator('#toast.on button').count()); await p.locator('#shMore').click(); assert.equal(await p.locator('#toast.on').count(), 0); await p.locator('#undo').click(); await p.locator('#undo').click(); assert.equal(await p.locator('.card').count(), 4); ok(T('the Undo message goes away when something else changes'));

    // Ctrl+P without opening the sheet first
    await p.locator('[data-menu=sunday]').click(); await p.evaluate(() => { $('sheet').innerHTML = ''; dispatchEvent(new Event('beforeprint')); }); await p.emulateMedia({ media: 'print' }); assert.ok(await p.locator('#sheet').isVisible()); assert.ok((await p.locator('#sheet').innerText()).includes('Roast chicken in'));
    await p.emulateMedia({ media: 'screen' }); await p.locator('[data-menu=puzzle]').click(); await p.evaluate(() => dispatchEvent(new Event('beforeprint'))); assert.ok(/does not fit yet/.test(await p.locator('#sheet').textContent())); ok(T('printing the page prints the sheet, with a warning when there are clashes'));

    // the clock wraps at midnight, and an oven that needs no time to change heat still gets its settings
    await p.locator('[data-menu=sunday]').click(); await p.locator('#serve').fill('23:50'); await p.keyboard.press('Enter'); await p.locator('[data-nudge="15"]').click(); assert.equal(await p.locator('#serve').inputValue(), '00:05'); assert.equal(await stamp(), 'It all fits');
    await p.locator('[data-menu=sunday]').click(); await p.evaluate(() => { Object.assign(prefs, { up: 0, down: 0 }); refresh(); }); assert.ok(/Turn to 200/.test(await p.locator('#ticket').innerText())); await p.evaluate(() => { Object.assign(prefs, { up: 2, down: 4 }); refresh(); }); ok(T('past midnight, and an oven that changes heat at once'));
    assert.deepEqual(errors, []); assert.deepEqual(requests, []); ok(T('no errors and no network requests'));

    // following the real clock, with a chime and a late step
    if (label === 'computer') {
      const q = await ctx.newPage(); await q.clock.install({ time: new Date(2027, 0, 9, 16, 10) }); await q.goto(url); await q.clock.runFor(1000);
      await q.locator('[data-menu=sunday]').click(); await q.locator('#ticket [data-act=cook]').click(); await q.locator('[data-c=clock]').click(); await q.clock.runFor(1000);
      assert.ok(/^9:5\d$/.test((await q.locator('.num').innerText()).replace(/\s/g, ''))); await q.clock.fastForward(10 * 60000); await q.clock.runFor(500); assert.ok(await q.locator('.next.due').count()); await q.locator('[data-c=done]').click();
      await q.clock.fastForward(15 * 60000 + 7 * 60000); await q.clock.runFor(500); await q.locator('[data-c=done]').click(); await q.clock.runFor(500);
      const late = await q.evaluate(() => [Cook.state.o.serve, Cook.state.dishes.find(d => d.name === 'Roast chicken').start]); assert.ok(late[0] > 1140 && late[0] <= 1150, String(late)); assert.equal(late[1] - (16 * 60 + 35), late[0] - 1140); ok('real clock: countdown, due, and a step done late moves the rest');
      await q.reload(); await q.clock.runFor(1000); assert.ok(await q.locator('#cook .next').isVisible()); ok('real clock: cook mode continues after a reload'); await q.close();
      // an evening before the day of the dinner, a double tap, and leaving by mistake
      const late2 = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-GB' }), night = await late2.newPage(); await night.clock.install({ time: new Date(2027, 0, 9, 22, 0) }); await night.goto(url); await night.clock.runFor(1000); await night.locator('[data-menu=sunday]').click(); await night.locator('#serve').fill('1:30'); await night.keyboard.press('Enter');
      await night.locator('#ticket [data-act=cook]').click(); assert.ok(/first step in 50 min/.test(await night.locator('.ask .big').innerText())); ok('a dinner after midnight can be followed the evening before');
      await night.keyboard.press('Enter'); await night.clock.runFor(1000); assert.ok(/^49:|^50:/.test((await night.locator('.num').innerText()).replace(/\s/g, ''))); await night.locator('[data-c=done]').dblclick(); assert.deepEqual(await night.evaluate(() => Cook.state.done), ['on:']); ok('a double tap ticks off one step only, and Enter works without a mouse');
      await night.locator('[data-c=close]').click(); await night.clock.runFor(200); await night.reload(); await night.clock.runFor(1000); assert.ok(await night.locator('#cook').isHidden()); await night.locator('#ticket [data-act=cook]').click(); await night.locator('[data-c=resume]').click(); assert.deepEqual(await night.evaluate(() => Cook.state.done), ['on:']); await late2.close(); ok('cook mode that was left can be continued');
      const link = await ctx.newPage(); const hash = await p.evaluate(() => { fresh('easter'); return pack64(S); }); await link.goto(url + '#menu=' + hash); await link.waitForTimeout(400); assert.equal(await link.locator('.card .name').first().inputValue(), 'Leg of lamb');
      await link.goto('about:blank'); await link.goto(url + '#menu=broken'); await link.waitForTimeout(300); assert.ok((await link.locator('#toast').innerText()).includes('could not be read')); ok('copied link opens the menu, a broken one is refused');
    }
    await ctx.close();
  }
  await b.close(); console.log(n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
