import RootDocument from '@/app/_shared/RootDocument';
import { createRootMetadata, rootViewport } from '@/utils/rootLayoutConfig';

export const metadata = createRootMetadata('en');
export const viewport = rootViewport;

const EnglishRootLayout = ({ children }: { children: React.ReactNode }) => (
  <RootDocument locale='en'>{children}</RootDocument>
);

export default EnglishRootLayout;
