/* Example menus. The numbers are made up to show how the planner works. They are not recipes.
 * Dish: [name, picture, colour, C: [temp, lo, hi], F: [temp, lo, hi], minutes, rest, may wait (null = any time), half shelves] */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Menus = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const list = [
    { key: 'sunday', name: 'Sunday roast', serve: 1140, from: 900, shelves: 2, dishes: [
      ['Roast chicken', 'bird', 'crust', [180, 170, 190], [350, 340, 375], 90, 20, 45, 2],
      ['Roast potatoes', 'potato', 'butter', [210, 200, 220], [410, 390, 425], 50, 0, 10, 2],
      ['Honey carrots', 'carrot', 'carrot', [200, 185, 220], [390, 365, 425], 35, 0, 15, 1],
      ['Apple crumble', 'pie', 'beet', [180, 170, 200], [350, 340, 390], 40, 10, null, 1]] },
    { key: 'thanksgiving', name: 'Thanksgiving', serve: 1020, from: 600, shelves: 3, dishes: [
      ['Turkey', 'bird', 'crust', [165, 160, 180], [325, 320, 350], 200, 40, 70, 4],
      ['Stuffing', 'casserole', 'sage', [180, 170, 200], [350, 340, 390], 45, 5, 25, 1],
      ['Green bean bake', 'greens', 'pea', [180, 175, 200], [350, 345, 390], 35, 0, 25, 1],
      ['Sweet potatoes', 'tray', 'carrot', [200, 185, 215], [400, 365, 425], 50, 0, 15, 2],
      ['Dinner rolls', 'bread', 'butter', [190, 180, 200], [375, 350, 400], 15, 5, 10, 1],
      ['Pumpkin pie', 'pie', 'salmon', [175, 165, 185], [350, 325, 365], 55, 0, null, 1]] },
    { key: 'christmas', name: 'Christmas dinner', serve: 960, from: 600, shelves: 3, dishes: [
      ['Turkey crown', 'bird', 'crust', [175, 165, 185], [345, 330, 365], 130, 30, 70, 4],
      ['Roast potatoes', 'potato', 'butter', [205, 195, 220], [400, 385, 425], 55, 0, 10, 2],
      ['Parsnips', 'carrot', 'sage', [200, 190, 220], [390, 375, 425], 40, 0, 15, 1],
      ['Red cabbage', 'casserole', 'plum', [170, 150, 190], [340, 300, 375], 75, 0, null, 1],
      ['Nut roast', 'bread', 'pea', [180, 170, 200], [355, 340, 390], 45, 10, 30, 1],
      ['Mince pies', 'pie', 'berry', [190, 180, 200], [375, 355, 390], 20, 10, null, 1]] },
    { key: 'easter', name: 'Easter lunch', serve: 780, from: 510, shelves: 2, dishes: [
      ['Leg of lamb', 'joint', 'salmon', [170, 160, 180], [340, 320, 355], 105, 25, 50, 2],
      ['Potato gratin', 'casserole', 'butter', [170, 160, 185], [340, 320, 365], 75, 10, 30, 1],
      ['Hot cross buns', 'bread', 'crust', [200, 190, 210], [390, 375, 410], 20, 10, null, 1],
      ['Asparagus tray', 'greens', 'pea', [205, 195, 220], [400, 385, 425], 15, 0, 10, 2]] },
    { key: 'puzzle', name: 'Five-dish puzzle', serve: 1140, from: 930, shelves: 2, jammed: true, dishes: [
      ['Lasagne', 'casserole', 'beet', [180, 170, 190], [350, 340, 375], 50, 10, 45, 2],
      ['Baked fish', 'fish', 'sea', [200, 190, 210], [390, 375, 410], 25, 0, 10, 1],
      ['Garlic bread', 'bread', 'butter', [200, 190, 220], [390, 375, 425], 15, 0, 10, 1],
      ['Broccoli tray', 'greens', 'pea', [210, 200, 220], [410, 390, 425], 20, 0, 15, 2],
      ['Chocolate cake', 'cake', 'plum', [170, 160, 180], [340, 320, 355], 35, 0, null, 1]] },
    { key: 'impossible', name: 'An impossible one', serve: 1140, from: 1035, shelves: 2, dishes: [
      ['Pot roast', 'joint', 'crust', [160, 150, 170], [320, 300, 340], 60, 10, 75, 2],
      ['Pizza', 'pizza', 'salmon', [230, 220, 240], [450, 430, 465], 12, 0, 10, 2],
      ['Baked potatoes', 'potato', 'butter', [200, 180, 210], [390, 355, 410], 55, 0, 30, 2]] }
  ];
  const make = (key, unit) => {
    const m = list.find(x => x.key === key), F = unit === 'F' ? 4 : 3, G = F === 3 ? 4 : 3;
    return { serve: m.serve, from: m.from, shelves: m.shelves, jammed: !!m.jammed, dishes: m.dishes.map((d, i) => ({
      id: key[0] + i, name: d[0], icon: d[1], color: d[2], u: unit, temp: d[F][0], lo: d[F][1], hi: d[F][2],
      alt: { temp: d[G][0], lo: d[G][1], hi: d[G][2] }, mins: d[5], rest: d[6], wait: d[7], size: d[8], start: 0, lane: null, lock: false })) };
  };
  return { list, make };
});
