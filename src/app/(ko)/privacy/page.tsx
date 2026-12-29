import PrivacyPage, { createPrivacyMetadata } from '@/app/_shared/privacy';

export const metadata = createPrivacyMetadata('ko');

const Page = () => <PrivacyPage locale='ko' />;

export default Page;
