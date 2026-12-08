// 라이엇 서버 상태 응답에서 한국어 점검·장애 공지만 뽑는다.
const ko = (list) => list?.find((t) => t.locale === 'ko_KR')?.content ?? '';
export function readNotices(data, now = Date.now()) {
  const all = [...(data?.maintenances ?? []).map((x) => [x, '점검']), ...(data?.incidents ?? []).map((x) => [x, '장애'])];
  return all.filter(([x]) => x.maintenance_status !== 'complete' && !(x.archive_at && Date.parse(x.archive_at) <= now)).map(([x, kind]) => {
    const last = (x.updates ?? []).filter((u) => u.publish !== false).sort((a, b) => Date.parse(b.updated_at ?? b.created_at) - Date.parse(a.updated_at ?? a.created_at))[0];
    return { id: `${x.id}-${last?.id ?? 0}`, kind: kind === '점검' && x.maintenance_status === 'scheduled' ? '점검 예정' : kind === '점검' ? '점검 중' : '장애', text: ko(last?.translations) || ko(x.titles) };
  }).filter((x) => x.text);
}
