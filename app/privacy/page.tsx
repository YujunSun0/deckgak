// 개인정보처리방침. 사이트가 실제로 하는 일만 적는다. 기능을 바꾸면 이 페이지도 같이 고친다.
// 근거: 회원가입·로그인·분석 도구·광고 없음. 브라우저 저장은 components/builder.tsx, finder.tsx, server-notice.tsx.
// 랭킹은 라이엇 API의 공개 정보(app/ranking). 이미지는 라이엇 Data Dragon에서 받는다(lib/info.ts).
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta('/privacy', '개인정보처리방침', '덱각 개인정보처리방침');

const UPDATED = '2026년 12월 10일';

export default function Page() {
  return (
    <article className="policy">
      <h1>개인정보처리방침</h1>
      <p className="sub">시행일 {UPDATED}</p>

      <h2>요약</h2>
      <ul>
        <li>덱각은 회원가입과 로그인이 없고, 이름·이메일·전화번호 같은 개인정보를 받지 않아요.</li>
        <li>방문자를 추적하는 분석 도구, 광고, 쿠키를 쓰지 않아요.</li>
        <li>배치툴과 덱 찾기에서 입력한 내용은 내 브라우저에만 저장되고 덱각 서버로 보내지 않아요.</li>
      </ul>

      <h2>1. 브라우저에 저장하는 것</h2>
      <p>편하게 쓰도록 아래 내용을 이 기기의 브라우저 저장소(로컬 저장소, 세션 저장소)에 남겨요. 덱각 서버로 보내지 않고, 브라우저 설정에서 사이트 데이터를 지우면 함께 지워져요.</p>
      <ul>
        <li><b>배치툴:</b> 마지막으로 배치한 챔피언과 아이템</li>
        <li><b>덱 찾기:</b> 입력한 챔피언과 아이템 (브라우저 탭을 닫으면 지워짐)</li>
        <li><b>서버 알림:</b> 이미 닫은 점검·장애 알림의 번호</li>
      </ul>
      <p>배치툴의 공유 주소에는 배치 내용이 주소 끝(# 뒤)에 들어가요. 이 부분은 브라우저가 서버로 보내지 않아요.</p>

      <h2>2. 접속 기록</h2>
      <p>사이트는 Vercel에서 운영해요. 다른 웹사이트처럼 페이지를 열 때 IP 주소, 브라우저 종류, 요청한 주소, 시각이 Vercel의 서버 기록에 남을 수 있어요. 덱각은 이 기록을 오류와 보안 문제를 확인할 때만 보고, 방문자를 알아보거나 다른 곳에 넘기는 데 쓰지 않아요. 보관 기간은 Vercel의 정책을 따라요.</p>

      <h2>3. 다른 회사에서 받는 내용</h2>
      <ul>
        <li><b>챔피언·아이템 이미지:</b> Riot Games의 Data Dragon에서 브라우저가 직접 받아요. 이때 Riot Games가 IP 주소 같은 접속 정보를 받을 수 있어요.</li>
        <li><b>출처 영상:</b> 유튜브 영상은 링크로만 연결해요. 링크를 누르면 유튜브의 개인정보처리방침이 적용돼요.</li>
      </ul>

      <h2>4. YouTube API 서비스</h2>
      <p>덱각은 공략 영상을 찾으려고 YouTube API 서비스를 써요. 공개 영상의 제목, 길이, 올린 날짜, 조회수와 채널 이름, 구독자 수만 받고, 방문자의 YouTube 계정이나 시청 기록에는 접근하지 않아요. 받은 영상 정보는 매일 새로 고치고, 쓰지 않는 영상 정보는 30일 안에 지워요.</p>
      <p>덱각을 쓰면 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube 서비스 약관</a>에 동의하는 것으로 봐요. YouTube가 정보를 다루는 방식은 <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google 개인정보처리방침</a>에서 볼 수 있어요.</p>
      <p>덱 정보는 덱각이 AI로 영상 내용을 정리한 것이고, YouTube나 영상 제작자가 만든 내용이 아니에요.</p>

      <h2>5. 랭킹에 나오는 플레이어 정보</h2>
      <p>랭킹 페이지는 Riot Games API가 공개하는 한국 서버 상위 플레이어의 정보(라이엇 ID, 프로필 아이콘, 티어, 점수, 전적)를 보여줘요. 전적 통계는 이름 없이 게임 결과만 모아서 계산해요. 내 정보가 나오지 않길 바라면 아래 연락처로 알려 주세요. 확인 뒤 표시하지 않을게요.</p>

      <h2>6. 문의</h2>
      <p>개인정보에 관한 문의와 요청은 이메일 <a href="mailto:yujunsun0+deckgak@gmail.com">yujunsun0+deckgak@gmail.com</a>으로 보내 주세요.</p>

      <h2>7. 바뀔 때</h2>
      <p>새 기능 때문에 처리하는 정보가 바뀌면 이 페이지를 먼저 고치고 시행일을 바꿔요.</p>
    </article>
  );
}
