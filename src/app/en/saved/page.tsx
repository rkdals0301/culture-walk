import SavedPage, { createSavedMetadata } from '@/app/_shared/saved';

export const metadata = createSavedMetadata('en');

const Page = () => <SavedPage locale='en' />;

export default Page;
