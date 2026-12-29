import PrivacyPage, { createPrivacyMetadata } from '@/app/_shared/privacy';

export const metadata = createPrivacyMetadata('en');

const Page = () => <PrivacyPage locale='en' />;

export default Page;
