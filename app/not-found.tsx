import Link from 'next/link';

export default function NotFound() {
  return <div className="notice"><h1>없는 페이지예요</h1><p><Link href="/">홈으로 가기</Link></p></div>;
}
