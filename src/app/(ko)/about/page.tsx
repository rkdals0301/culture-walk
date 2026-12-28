import AboutPage, { createAboutMetadata } from '@/app/_shared/about';

export const metadata = createAboutMetadata('ko');

const Page = () => <AboutPage locale='ko' />;

export default Page;
