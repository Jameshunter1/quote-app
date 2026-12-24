import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html:
              'input:focus, textarea:focus { outline: none !important; } html, body, #root, #root > div { background-color: #7AADD9; }',
          }}
        />
      </head>
      <body style={{ backgroundColor: '#7AADD9' }}>{children}</body>
    </html>
  );
}
