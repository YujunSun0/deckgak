// "아칼리"는 "K/DA 아칼리"와 "True Damage 아칼리" 둘 다 될 수 있다.
export const sameUnit = (a, b) => a === b || a.endsWith(` ${b}`) || b.endsWith(` ${a}`);
