// 탭 아이콘과 홈 화면 아이콘: 남색 바탕에 연두색 "각".
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function iconImage(px: number) {
  const data = await readFile(join(process.cwd(), 'assets/fonts/Pretendard-Bold.otf'));
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0c1122', borderRadius: px * 0.22, color: '#b6ee5a', fontSize: px * 0.72, fontFamily: 'Pretendard' }}>각</div>,
    { width: px, height: px, fonts: [{ name: 'Pretendard', data, weight: 700, style: 'normal' }] },
  );
}
