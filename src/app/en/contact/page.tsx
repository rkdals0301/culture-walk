import ContactPage, { createContactMetadata } from '@/app/_shared/contact';

export const metadata = createContactMetadata('en');

const Page = () => <ContactPage locale='en' />;

export default Page;
