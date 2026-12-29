import CultureDetailPage, { createCultureDetailMetadata } from '@/app/_shared/cultureDetail';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = async ({ params }: PageProps) => createCultureDetailMetadata((await params).id, 'en');

const Page = async ({ params }: PageProps) => <CultureDetailPage id={(await params).id} locale='en' />;

export default Page;
