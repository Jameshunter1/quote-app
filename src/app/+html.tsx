import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#4F8FCB" />
        <meta
          name="description"
          content="SiteProof helps contractors write on-site quotes, capture signed change orders, and keep proof on the phone."
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html:
              'input:focus, textarea:focus { outline: none !important; } html, body, #root, #root > div { background-color: #4F8FCB; }',
          }}
        />
      </head>
      <body style={{ backgroundColor: '#4F8FCB' }}>{children}</body>
    </html>
  );
}
