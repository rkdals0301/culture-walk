import ContactPage, { createContactMetadata } from '@/app/_shared/contact';

export const metadata = createContactMetadata('ko');

const Page = () => <ContactPage locale='ko' />;

export default Page;
