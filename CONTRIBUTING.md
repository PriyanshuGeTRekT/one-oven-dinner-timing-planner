# Contributing to OvenJam

Bug reports, ideas and pull requests are welcome.

## Run and test

```bash
npx serve .
node test/engine.test.js
npm i --no-save playwright-core && node test/browser.test.js
```

## Style

- Plain HTML, CSS and JavaScript. No framework, no build step, nothing loaded from other servers.
- Planning lives in `js/engine.js` and has no page code in it. Every rule there needs a test.
- It must work with a finger on a phone as well as with a mouse and keyboard.
- No advice on food safety or on when food is done. OvenJam only calculates with the numbers people type in.
- Only describe what you really tested, and update `README.md` and `CHANGELOG.md` when something changes.

## Privacy reminder

Look at your screenshots before you post them. Remove names and anything private.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
