import RootDocument from '@/app/_shared/RootDocument';
import { createRootMetadata, rootViewport } from '@/utils/rootLayoutConfig';

export const metadata = createRootMetadata('ko');
export const viewport = rootViewport;

const KoreanRootLayout = ({ children }: { children: React.ReactNode }) => (
  <RootDocument locale='ko'>{children}</RootDocument>
);

export default KoreanRootLayout;
