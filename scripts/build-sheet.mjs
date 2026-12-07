// 챔피언 얼굴과 이름을 모은 도감 HTML을 만든다. Edge로 캡처해 data/champions.png로 쓴다.
import { writeFile } from 'node:fs/promises';
const v = (await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json())[0];
const d = Object.values((await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${v}/data/ko_KR/tft-champion.json`)).json()).data);
console.log(d.length, JSON.stringify(d[0]));
await writeFile(process.argv[2], `<meta charset=utf-8><style>body{margin:8px;display:grid;grid-template-columns:repeat(12,110px);gap:6px;background:#fff;font:bold 15px "Malgun Gothic"}div{text-align:center}img{width:110px;height:110px;object-fit:cover;display:block}</style>${d.map((c) => `<div><img src="https://ddragon.leagueoflegends.com/cdn/${v}/img/tft-champion/${c.image.icon ?? c.image.full}">${c.name}</div>`).join('')}`);
