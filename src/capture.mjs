// 유튜브 영상을 1080p로 틀어 몇 군데 화면을 캡처한다. 배치 그림 읽기에 쓴다.
// 영상 링크를 AI에 바로 주면 화질이 낮아 칸 위치를 못 읽는다(2026-12-11 시험: 캡처 96%, 링크 거의 실패).
import { chromium } from 'playwright';

// 공략 영상은 보통 앞 2분 안에 완성 배치 그림을 보여 준다.
export const TIMES = [8, 15, 25, 40, 60, 90];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser() {
  return chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
}

// 돌려주는 값: [{ at: 초, jpg: Buffer }]. 영상을 못 열면 빈 배열과 이유.
export async function capture(browser, videoId, times = TIMES) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  try {
    await page.goto(`https://www.youtube.com/watch?v=${videoId}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    // 동의 화면이 나오면 거절(필수만)을 누른다.
    await page.locator('button[aria-label*="Reject"], button[aria-label*="거부"]').first().click({ timeout: 3_000 }).catch(() => {});
    const ok = await page.waitForFunction(() => document.querySelector('#movie_player')?.getDuration?.() > 0, null, { timeout: 45_000 }).then(() => true, () => false);
    if (!ok) return { frames: [], why: (await page.title()) || '플레이어 없음' };
    // 광고가 끝날 때까지 기다린다(건너뛰기 버튼이 있으면 누른다).
    for (let i = 0; i < 90; i++) {
      const ad = await page.evaluate(() => document.querySelector('#movie_player')?.classList.contains('ad-showing'));
      if (!ad) break;
      await page.locator('.ytp-skip-ad-button, .ytp-ad-skip-button-modern').first().click({ timeout: 500 }).catch(() => {});
      await sleep(1_000);
    }
    const duration = await page.evaluate(() => document.querySelector('#movie_player').getDuration());
    // 플레이어만 화면 전체에 띄운다.
    await page.evaluate(() => {
      const p = document.querySelector('#movie_player');
      p.setPlaybackQualityRange?.('hd1080', 'hd1080');
      for (const el of document.body.children) el.style.display = 'none';
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000';
      document.body.appendChild(box); box.appendChild(p);
      p.style.cssText = 'width:1920px;height:1080px'; p.setSize?.(1920, 1080);
      document.querySelectorAll('.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top,.ytp-pause-overlay,.ytp-ce-element,.iv-branding').forEach((e) => (e.style.display = 'none'));
    });
    const frames = [];
    for (const at of times.filter((t) => t < duration - 1)) {
      await page.evaluate((t) => { const p = document.querySelector('#movie_player'); p.seekTo(t, true); p.playVideo(); }, at);
      // 고화질 조각이 들어올 때까지 조금 재생하고 멈춘다.
      await sleep(2_500);
      await page.evaluate(() => document.querySelector('#movie_player').pauseVideo());
      await sleep(400);
      const q = await page.evaluate(() => document.querySelector('#movie_player').getPlaybackQuality());
      frames.push({ at, quality: q, jpg: await page.screenshot({ type: 'jpeg', quality: 85 }) });
    }
    return { frames, why: frames.length ? '' : '영상이 너무 짧음' };
  } catch (e) {
    return { frames: [], why: e.message.split('\n')[0] };
  } finally {
    await page.close();
  }
}
