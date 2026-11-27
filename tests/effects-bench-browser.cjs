'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright', {
    paths:[process.env.DRIFTWORKS_BROWSER_MODULES || process.cwd()]
}));
const origin = 'http://localhost:8000';
const output = path.resolve(__dirname,'../output/effects-bench');

(async () => {
    fs.mkdirSync(output,{recursive:true});
    const browser = await chromium.launch({
        channel:process.env.DRIFTWORKS_BROWSER_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined)
    });
    try {
        const page = await browser.newPage({viewport:{width:1280,height:840},deviceScaleFactor:1});
        const errors = [];
        page.on('pageerror', error => errors.push(error.stack));
        page.on('response', response => {if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) errors.push(response.url());});
        const child = () => page.frameLocator('#fixture iframe');
        const ready = async file => {
            await page.waitForFunction(file => {
                const frame = document.querySelector('#fixture iframe');
                return frame?.contentWindow?.location.pathname.endsWith('/'+file) &&
                    frame.contentWindow.effectsView && frame.contentDocument.documentElement.classList.contains('effects-embedded');
            }, file);
            assert.equal(await page.locator('iframe').count(),1);
            assert.deepEqual(errors,[]);
        };
        const capture = name => page.screenshot({path:path.join(output,name+'.png')});
        async function seek(time) {
            await page.locator('#timeline').fill(String(time));
            await page.waitForFunction(time => {
                const view = document.querySelector('iframe').contentWindow.effectsView;
                return !view.playing() && Math.abs(Number(view.timeline.value)-time)<.011;
            },time);
        }
        await page.goto(origin+'/');
        await page.getByRole('link',{name:/Weapons & Effects/}).click();
        await ready('bolt-lab.html');
        assert.equal(await child().locator('#pause').isVisible(),false);
        await child().locator('#palette').selectOption('all');
        await child().locator('#view').selectOption('crossing');
        await page.locator('#speed').selectOption('0.25');
        assert.equal(await child().locator('#speed').inputValue(),'0.25');
        await page.locator('#replay').click();
        await page.waitForFunction(()=>/ [1-9]\d* volleys/.test(document.querySelector('iframe').contentDocument.getElementById('stats').textContent));
        await page.locator('#play').click();
        await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.getElementById('stats').textContent.startsWith('PAUSED'));
        await page.locator('#camera').click();
        await capture('projectiles');

        await page.locator('#tab-projectiles').focus();
        await page.keyboard.press('ArrowRight');
        await ready('hull-impact.html');
        assert.equal(await page.locator('#tab-impacts').getAttribute('aria-selected'),'true');
        await seek(.08);
        await capture('gun-impact');
        await child().locator('#effect').selectOption('warhead');
        await seek(.28);
        await capture('warhead-impact');
        await page.locator('#comparison').selectOption('orbital');
        await ready('impact-lab.html');
        await child().locator('#sequence').selectOption('original');
        await seek(32);
        assert.equal(await child().locator('#sequence').inputValue(),'original');
        await page.locator('#camera').click();
        await capture('orbital-comparison');

        await page.locator('#tab-explosions').click();
        await ready('explosion-lab.html');
        await child().locator('#preset').selectOption('capital');
        await seek(.65);
        await page.locator('#camera').click();
        await capture('explosion');
        await page.locator('#replay').click();
        await page.waitForFunction(()=>document.querySelector('iframe').contentWindow.effectsView.playing());

        await page.locator('#tab-shields').click();
        await ready('fighter-shields.html');
        assert.equal(await page.locator('#camera').isDisabled(),true,'Fixed fighter benchmark camera');
        await child().locator('#mode').selectOption('3');
        await child().locator('#count').selectOption('16');
        await page.locator('#replay').click();
        await capture('fighter-shields');
        await page.locator('#comparison').selectOption('capital');
        await ready('capital-shields.html');
        await child().locator('#bow').click();
        await page.locator('#camera').click();
        await page.locator('#replay').click();
        await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.getElementById('status').textContent.includes('Aegis / original metre scale'));
        await capture('capital-shields');
        await child().locator('#pixel-compare').click();
        await child().locator('#pixel-review').waitFor();
        assert.equal(await child().locator('#pixel-images figure').count(),3);
        await child().locator('#pixel-diff').click();
        assert.equal(await child().locator('#pixel-images').getAttribute('data-view'),'diff');
        await child().locator('#pixel-close').click();
        await page.reload();
        await ready('capital-shields.html');
        await page.setViewportSize({width:390,height:844});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await capture('mobile');
        assert.deepEqual(errors,[]);
        console.log('PASS Weapons & Effects: all tabs, playback and scrubbing, old comparison presets, capital pixel review, deep links and mobile.');
    } finally {
        await browser.close();
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
