import { Modal } from '@/components/modal';

// 사이트 안에서 덱을 누르면 보던 화면 위에 모달로 뜬다. 주소로 바로 들어오면 app/decks/[id]의 전체 화면이 열린다.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Modal>{children}</Modal>;
}
