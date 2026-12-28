import MapPage, { createMapMetadata } from '@/app/_shared/map';

export const metadata = createMapMetadata('en');
export const dynamic = 'force-dynamic';

const Page = () => <MapPage locale='en' />;

export default Page;
