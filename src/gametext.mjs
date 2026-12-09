// 게임 문구를 사이트에 쓸 글로 바꾼다. 값을 모르는 자리(?)가 든 줄은 뺀다. 롤체지지 자료와 CommunityDragon 자료가 같이 쓴다.
export const unknown = new Set();
export const WORD = { scaleAP: '주문력', scaleAD: '공격력', scaleHealth: '체력', scaleArmor: '방어력', scaleMR: '마법 저항력', scaleAS: '공격 속도', scaleDA: '피해 증폭', scaleCrit: '치명타', scaleCritMult: '치명타 피해', scaleSV: '모든 피해 흡혈', scaleDR: '내구력', TFTManaRegen: '마나 재생', scaleMana: '마나', Star: '성', Mana: '마나', goldCoins: '골드', set14AmpIcon: '' };
export const clean = (s) => (s ?? '')
  .replace(/증가\?/g, '증가')
  .replace(/(%i:\w+%)(?=%i:)/g, '$1·')
  .replace(/%i:(\w+)%/g, (_, k) => { if (!(k in WORD)) unknown.add(k); return WORD[k] ?? ''; })
  .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/ ?\([^()\n]*\?[^()\n]*\)/g, '')
  // 게임 중에만 정해지는 값(?)이 든 줄은 뺀다.
  .split('\n').filter((l) => !/\?(%|\/|$)/.test(l) && !(/\?/.test(l) && /^\(|^[^.]{0,14}: /.test(l))).join('\n')
  .replace(/\?(?=만큼|의| 획득)/g, '일정량')
  .replace(/\n(?=\d+(\n|$))/g, ' ').replace(/(\S+) \1(?=\s)/g, '$1').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
