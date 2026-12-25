# Changelog

All notable changes to OvenJam are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.1] - 2026-12-25

### Fixed
- With 0 minutes typed in for changing the heat, the plan left out the "Turn to" steps.
- The dial could be turned so early that a short dish going in during the change got the wrong heat.
- Cook mode did not see that a dinner after midnight starts the same evening.
- A double tap on "Done" ticked off two steps. Leaving cook mode lost your place; now you can go on.
- Cook mode puts the keyboard on the main button, and closing the fridge sheet puts it back where it was.
- `Ctrl+P` on the plan printed an empty page. It now prints the fridge sheet, with a warning if the plan still has clashes.
- Time labels of very long plans overlapped, on the page and on the fridge sheet. Long dish names no longer run out of the paper slip.
- The "Undo" in the message after removing a dish undid the wrong thing when something else had changed since.
- Suggestions and the start time now say "the day before" or "the next day". The dinner time buttons work past midnight.

## [1.0.0] - 2026-12-25

### Added
- Oven window with shelves: dishes as blocks that you drag, with every start time.
- Live clash messages for space, heat, time to change the heat, dinner time and waiting time.
- "Un-jam it" (smallest change) and "Pack the oven" (new plan), and reasons plus single changes when a menu cannot fit.
- Preheating and heat changes, adjustable to your oven.
- Cook mode with countdown, chime, running-late buttons and a practice run.
- Printable fridge sheet, copy as text, copy a link.
- Celsius and Fahrenheit, 24-hour and am/pm, light and dark, six example menus.
