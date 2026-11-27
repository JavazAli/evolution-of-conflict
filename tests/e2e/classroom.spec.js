import {test,expect} from '@playwright/test';
test('Mobile registration, nine digits, receipt restore and two tabs',async({browser})=>{const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();await page.goto('/?demo=1');await page.getByLabel('نام و نام خانوادگی',{exact:true}).fill('دانشجوی آزمایشی');await page.getByLabel('شمارهٔ دانشجویی ۹ رقمی').fill('۴۰۱۱۲۳۴۵۶');await page.getByLabel('توی بازی چی صدات کنیم؟').fill('فندق');await page.locator('input[value="anti"]').check({force:true});await page.getByRole('button',{name:'انتخابم نهاییه!'}).click();await expect(page.locator('#waiting')).toBeVisible();await expect(page.locator('#waiting-title')).toContainText('فندق');await page.reload();await expect(page.locator('#waiting')).toBeVisible();const second=await context.newPage();await second.goto('/?demo=1');await expect(second.locator('#waiting')).toBeVisible();await expect(second.locator('#registration')).toBeHidden();await context.close();});
test('Thirty exact rounds, full fifty-player ranking and no elimination in the first section',async({page})=>{
 await page.setViewportSize({width:1280,height:632});
 await page.goto('/admin/?demo=1');await expect(page).toHaveURL(/\/demo\/$/);
 await expect(page.locator('#demo-play')).toBeInViewport();await expect(page.locator('#demo-arena .agent').first()).toBeInViewport();
 await expect(page.locator('#demo-arena .agent')).toHaveCount(50);await expect(page.locator('#demo-ranking tr')).toHaveCount(50);
 await expect(page.locator('#round-number')).toHaveText('۰');await expect(page.locator('#demo-score-chart svg')).toBeVisible();
 await page.locator('#demo-next').click();await expect(page.locator('#round-number')).toHaveText('۱');
 const first=await page.locator('#demo-ranking tr').first().innerText();
 await page.locator('#demo-last').click();await expect(page.locator('#round-number')).toHaveText('۳۰');
 await expect(page.locator('#demo-arena .agent')).toHaveCount(50);await expect(page.locator('#demo-next')).toBeDisabled();
 await expect(page.locator('#demo-originals')).toHaveText('۵۰ بازیکن اصلی');await expect(page.locator('#demo-copies')).toHaveText('۰ جایگزین');
 await expect(page.locator('#demo-outcome')).toBeVisible();expect(await page.locator('#demo-ranking tr').first().innerText()).not.toEqual(first);
 expect(new Set(await page.locator('#demo-arena .agent-name').allTextContents()).size).toBe(50);
 await expect(page.locator('#population-chart-card')).toBeHidden();
});
test('Evolution uses three explicit steps, compact clone names, and a fresh score for the next generation',async({page})=>{
 await page.goto('/demo/');await page.locator('#evolution-tab').click();await page.locator('#demo-last').click();
 await expect(page.locator('#demo-arena .vacant')).toHaveCount(0);await page.locator('#demo-action').click();
 await expect(page.locator('#demo-arena .vacant')).toHaveCount(5);await expect(page.locator('#demo-population')).toHaveText('۴۵ فعال + ۵ جای خالی');
 await page.locator('#demo-action').click();await expect(page.locator('#demo-arena .agent')).toHaveCount(50);await expect(page.locator('#demo-arena .lineage')).toHaveCount(5);
 for(const name of await page.locator('#demo-arena .newborn .agent-name').allTextContents())expect(name).toMatch(/^[A-Z]+·\d+$/);
 await expect(page.locator('#demo-score-chart svg')).toBeVisible();await expect(page.locator('#demo-population-chart svg')).toBeVisible();
 await page.locator('#demo-action').click();await expect(page.locator('#generation-label')).toHaveText('نسل ۲');await expect(page.locator('#round-number')).toHaveText('۰');
 expect((await page.locator('#demo-arena .agent-score').allTextContents()).every(v=>v==='0')).toBe(true);
 await page.locator('#demo-next').click();await expect(page.locator('#round-number')).toHaveText('۱');
 await page.locator('#match-tab').click();await expect(page.locator('#round-number')).toHaveText('۰');await expect(page.locator('#demo-arena .lineage')).toHaveCount(0);
});
test('Playback pauses, a 30-round match ends clearly, and the demo makes no backend requests',async({page})=>{
 const errors=[],backend=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/neon\.tech|script\.google\.com/.test(r.url()))backend.push(r.url());});
 await page.goto('/live/?demo=1');await expect(page).toHaveURL(/\/demo\/$/);await page.locator('#demo-speed').selectOption('4');await page.locator('#demo-play').click();
 await expect.poll(()=>page.locator('#round-number').innerText()).not.toEqual('۰');await page.locator('#demo-pause').click();
 const paused=await page.locator('#round-number').innerText();await page.waitForTimeout(400);await expect(page.locator('#round-number')).toHaveText(paused);
 await page.locator('#demo-play').click();await expect(page.locator('#round-number')).toHaveText('۳۰',{timeout:15000});await expect(page.locator('#demo-event')).toContainText('تمام شد');
 expect(errors).toEqual([]);expect(backend).toEqual([]);
});
test('A custom small society uses a complete fair score and fits a phone viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/demo/');await page.locator('#builder summary').click();
 for(const id of ['hawk','tft','grim','random','anti','turn'])await page.locator(`#count-${id}`).fill('0');await page.locator('#count-dove').fill('4');
 await page.locator('#demo-replacements').fill('1');await page.locator('#builder-form button[type=submit]').click();
 await page.locator('#demo-last').click();await expect(page.locator('#demo-ranking tr')).toHaveCount(4);
 for(const score of await page.locator('#demo-ranking td:last-child').allTextContents())expect(score).toBe('۲۷۰');
 for(const rank of await page.locator('#demo-ranking td:first-child').allTextContents())expect(rank).toBe('۱');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await expect(page.locator('#demo-outcome')).toContainText('مشترکاً');
});
