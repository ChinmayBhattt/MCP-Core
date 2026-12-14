import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MCP-Core — Universal AI Integration Platform',
  description:
    'Discover, configure, and integrate AI models, MCP servers, payments, and email systems into any application with dynamic AI prompts, SDKs, and production adapters.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#040407] text-[#f4f4f5] font-sans selection:bg-[#22d3ee]/30 selection:text-[#22d3ee]">
        {children}
      </body>
    </html>
  );
}
