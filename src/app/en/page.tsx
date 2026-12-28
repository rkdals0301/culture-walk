import HomePage, { createHomeMetadata } from '@/app/_shared/home';

export const metadata = createHomeMetadata('en');
export const dynamic = 'force-dynamic';

const Page = () => <HomePage locale='en' />;

export default Page;
