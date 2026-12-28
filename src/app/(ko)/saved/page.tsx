import SavedPage, { createSavedMetadata } from '@/app/_shared/saved';

export const metadata = createSavedMetadata('ko');

const Page = () => <SavedPage locale='ko' />;

export default Page;
