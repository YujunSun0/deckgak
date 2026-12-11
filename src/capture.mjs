// 유튜브 영상을 1080p로 틀어 몇 군데 화면을 캡처한다. 배치 그림 읽기에 쓴다.
// 영상 링크를 AI에 바로 주면 화질이 낮아 칸 위치를 못 읽는다(2026-12-11 시험: 캡처 96%, 링크 거의 실패).
// GitHub 서버에서는 플레이어가 뜨지 않아 이 PC에서 돌린다.
import { chromium } from 'playwright';

// 공략 영상은 보통 앞 2분 안에 완성 배치 그림을 보여 준다.
export const TIMES = [8, 15, 25, 40, 60, 90, 120];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ERROR = '.ytp-error, .ytp-error-content';

export async function openBrowser() {
  return chromium.launch({ headless: !process.env.CAPTURE_HEADFUL, channel: process.env.CAPTURE_CHANNEL || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
}

// 한 장면: 그 시각부터 여는 새 페이지에서 재생이 시작되면 멈추고 찍는다.
// 한 페이지에서 여러 번 건너뛰면 40초쯤 지나 재생 오류가 나서(2026-12-11) 장면마다 새로 연다.
async function shot(browser, videoId, at) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  try {
    await page.goto(`https://www.youtube.com/watch?v=${videoId}&t=${at}s`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.locator('button[aria-label*="Reject"], button[aria-label*="거부"]').first().click({ timeout: 2_000 }).catch(() => {});
    const ok = await page.waitForFunction(() => document.querySelector('#movie_player')?.getDuration?.() > 0, null, { timeout: 45_000 }).then(() => true, () => false);
    if (!ok) return { why: (await page.title()) || '플레이어 없음' };
    // 광고가 끝날 때까지 기다린다(건너뛰기 버튼이 있으면 누른다).
    for (let i = 0; i < 90; i++) {
      if (!(await page.evaluate(() => document.querySelector('#movie_player')?.classList.contains('ad-showing')))) break;
      await page.locator('.ytp-skip-ad-button, .ytp-ad-skip-button-modern').first().click({ timeout: 500 }).catch(() => {});
      await sleep(1_000);
    }
    const duration = await page.evaluate(() => document.querySelector('#movie_player').getDuration());
    if (at >= duration - 1) return { why: '영상보다 뒤', end: true };
    await page.evaluate((t) => {
      const p = document.querySelector('#movie_player');
      p.setPlaybackQualityRange?.('hd1080', 'hd1080');
      // 플레이어만 화면 전체에 띄운다.
      for (const el of document.body.children) el.style.display = 'none';
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000';
      document.body.appendChild(box); box.appendChild(p);
      p.style.cssText = 'width:1920px;height:1080px'; p.setSize?.(1920, 1080);
      const css = document.createElement('style');
      css.textContent = '.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top,.ytp-pause-overlay,.ytp-ce-element,.iv-branding,.ytp-spinner{display:none!important}';
      document.head.appendChild(css);
      if (Math.abs(p.getCurrentTime() - t) > 3) p.seekTo(t, true);
      p.playVideo();
    }, at);
    // 실제로 그 시각을 재생할 때까지 기다리고, 고화질 조각이 들어오게 조금 더 재생한 뒤 멈춘다.
    const playing = await page.waitForFunction((t) => { const p = document.querySelector('#movie_player'); return p.getPlayerState() === 1 && p.getCurrentTime() >= t + 0.3; }, at, { timeout: 25_000 }).then(() => true, () => false);
    if (!playing || (await page.locator(ERROR).first().isVisible().catch(() => false))) return { why: '재생 오류' };
    await sleep(1_500);
    await page.evaluate(() => document.querySelector('#movie_player').pauseVideo());
    await sleep(400);
    const quality = await page.evaluate(() => document.querySelector('#movie_player').getPlaybackQuality());
    return { frame: { at, quality, jpg: await page.screenshot({ type: 'jpeg', quality: 85 }) } };
  } catch (e) {
    return { why: e.message.split('\n')[0] };
  } finally {
    await page.close();
  }
}

// 돌려주는 값: { frames: [{ at: 초, quality, jpg: Buffer }], why: 실패 이유(모두 실패했을 때) }
export async function capture(browser, videoId, times = TIMES) {
  const frames = [], whys = [];
  for (const at of times) {
    const r = await shot(browser, videoId, at);
    if (r.frame) frames.push(r.frame); else whys.push(`${at}초 ${r.why}`);
    if (r.end) break;
  }
  return { frames, why: frames.length ? '' : whys.join(', ') };
}
