import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>SiteProof</title>
        <meta name="theme-color" content="#4E92D0" />
        <meta
          name="description"
          content="SiteProof helps contractors write on-site quotes, capture signed change orders, and keep proof on this device."
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html:
              'input:focus:not(:focus-visible), textarea:focus:not(:focus-visible) { outline: none !important; box-shadow: none !important; } input:focus-visible, textarea:focus-visible, [role="button"]:focus-visible, [role="switch"]:focus-visible, a:focus-visible { outline: 2px solid #1D4ED8 !important; outline-offset: 2px; } html, body, #root, #root > div { background-color: #4E92D0; }',
          }}
        />
      </head>
      <body style={{ backgroundColor: '#4E92D0' }}>{children}</body>
    </html>
  );
}
