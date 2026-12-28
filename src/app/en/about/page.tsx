import AboutPage, { createAboutMetadata } from '@/app/_shared/about';

export const metadata = createAboutMetadata('en');

const Page = () => <AboutPage locale='en' />;

export default Page;
