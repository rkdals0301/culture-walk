import MapDetailPage, { createMapDetailMetadata } from '@/app/_shared/mapDetail';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export const generateMetadata = async ({ params }: PageProps) => createMapDetailMetadata((await params).id, 'ko');

const Page = async ({ params }: PageProps) => <MapDetailPage id={(await params).id} locale='ko' />;

export default Page;
