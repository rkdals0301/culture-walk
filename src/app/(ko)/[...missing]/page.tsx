import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** Unknown addresses render inside this language's layout instead of the bare framework 404. */
const MissingPage = () => notFound();

export default MissingPage;
