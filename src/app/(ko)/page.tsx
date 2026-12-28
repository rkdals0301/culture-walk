import HomePage, { createHomeMetadata } from '@/app/_shared/home';

export const metadata = createHomeMetadata('ko');
export const dynamic = 'force-dynamic';

const Page = () => <HomePage locale='ko' />;

export default Page;
