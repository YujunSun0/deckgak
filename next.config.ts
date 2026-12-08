import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // 배포할 때 관리자 화면 파일도 함께 올린다.
  outputFileTracingIncludes: { '/admin': ['./admin/*.html'], '/admin/*': ['./admin/*.html'] },
};
export default config;
