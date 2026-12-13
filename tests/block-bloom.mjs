export default async function (page, { touch, shot, wait }) {
  const tap = async (x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  const drag = async (x0, y0, x1, y1) => { if (touch) { await page.touchscreen.touchStart(x0, y0); for (let i = 1; i <= 10; i++) await page.touchscreen.touchMove(x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); return { end: () => page.touchscreen.touchEnd() }; } await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); return { end: () => page.mouse.up() }; };
  const b = await page.evaluate(() => { const p = __G.btn.play; return [p.x + p.w / 2, p.y + p.h / 2]; });
  await tap(...b); await wait(700); await shot(1);
  const [sx, sy, tx, ty] = await page.evaluate(() => { const L = __G.L; const s = L.slots[0]; return [s.x, s.y, L.bx + L.bs * 0.3, L.by + L.bs * 0.75]; });
  const d = await drag(sx, sy, tx, ty); await wait(150); await shot(2); await d.end(); await wait(300);
  // set up a nearly full row and drop a single to see the bloom
  await page.evaluate(() => { const { S } = __G; for (let x = 0; x < 7; x++) S.board[3 * 8 + x] = 1 + (x % 6); for (let y = 0; y < 7; y++) S.board[y * 8 + 7] = 3; S.board[3 * 8 + 7] = 0; S.tray[0] = { s: 0, c: 4, used: false, x: 0, y: 0, k: 1 }; __G.place(0, 7, 3); });
  await wait(250); await shot(3); await wait(900);
  // no room left
  await page.evaluate(() => { const { S } = __G; for (let i = 0; i < 64; i++) S.board[i] = (i + Math.floor(i / 8)) % 2 ? 2 : 0; S.tray = [28, 22, 23].map((s) => ({ s, c: 1, used: false, x: 0, y: 0, k: 1 })); __G.checkOver(); });
  await wait(1200); await shot(4);
  const f = await page.evaluate(() => { const p = __G.btn.p1.visible && __G.btn.p1.label.startsWith('Fin') ? __G.btn.p1 : __G.btn.p2; return [p.x + p.w / 2, p.y + p.h / 2]; });
  await tap(...f); await wait(1500); await shot(5);
  await page.evaluate(() => { __G.S.over = null; __G.S.pausedMenu = true; }); await wait(300); await shot(6);
}
export async function more(page, { touch, shot, wait }) {}
