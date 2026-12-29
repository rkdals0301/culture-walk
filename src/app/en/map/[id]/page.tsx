import MapDetailPage, { createMapDetailMetadata } from '@/app/_shared/mapDetail';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export const generateMetadata = async ({ params }: PageProps) => createMapDetailMetadata((await params).id, 'en');

const Page = async ({ params }: PageProps) => <MapDetailPage id={(await params).id} locale='en' />;

export default Page;
