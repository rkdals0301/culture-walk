import GoogleAnalytics from '@/components/Analytics/GoogleAnalytics';
import WebVitalsReporter from '@/components/Analytics/WebVitalsReporter';
import BottomSheet from '@/components/BottomSheet/BottomSheetClientOnly';
import ClientReadyMarker from '@/components/Common/ClientReadyMarker';
import Header from '@/components/Header/Header';
import Main from '@/components/Main/Main';
import SideMenu from '@/components/SideMenu/SideMenuClientOnly';
import CustomToastContainer from '@/components/Toast/ToastContainer';
import { BottomSheetProvider } from '@/context/BottomSheetContext';
import { ExploreProvider } from '@/context/ExploreContext';
import { SideMenuProvider } from '@/context/SideMenuContext';
import type { Locale } from '@/i18n/locale';
import ThemeProvider from '@/providers/ThemeProvider';
import '@/styles/globals.scss';
import { serializeJsonLd } from '@/utils/jsonLd';
import { ADSENSE_CLIENT_ID, GA_MEASUREMENT_ID, createWebsiteStructuredData } from '@/utils/rootLayoutConfig';

import Script from 'next/script';

interface RootDocumentProps {
  locale: Locale;
  children: React.ReactNode;
}

/** The whole document around a page. Each language has its own root layout so `lang` is right in the served HTML. */
const RootDocument = ({ locale, children }: RootDocumentProps) => {
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link
          rel='preload'
          href='/assets/fonts/pretendard-1.3.9/split/PretendardVariable.subset.91.woff2'
          as='font'
          type='font/woff2'
          crossOrigin='anonymous'
        />
        {/* Blocks the first paint on purpose, or a dark page flashes white. next/script would run it too late. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script id='theme-initializer' src='/assets/scripts/theme-initializer.js' />
        {GA_MEASUREMENT_ID && <link rel='dns-prefetch' href='https://www.google-analytics.com' />}
      </head>
      <body suppressHydrationWarning className='min-h-dvh font-body'>
        <ClientReadyMarker />
        <WebVitalsReporter />
        <script
          id='website-structured-data'
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(createWebsiteStructuredData(locale)) }}
        />
        {ADSENSE_CLIENT_ID && (
          <Script
            id='google-adsense-script'
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
            strategy='afterInteractive'
            async
            crossOrigin='anonymous'
          />
        )}
        <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />
        <ThemeProvider>
          <CustomToastContainer />
          <ExploreProvider>
            <BottomSheetProvider>
              <SideMenuProvider>
                <Header />
                <SideMenu />
                <Main>{children}</Main>
                <BottomSheet />
              </SideMenuProvider>
            </BottomSheetProvider>
          </ExploreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
};

export default RootDocument;
