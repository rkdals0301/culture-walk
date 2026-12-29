import MapPage, { createMapMetadata } from '@/app/_shared/map';

export const metadata = createMapMetadata('ko');
export const dynamic = 'force-dynamic';

const Page = () => <MapPage locale='ko' />;

export default Page;
