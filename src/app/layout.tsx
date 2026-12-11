import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignMentor — Your proactive sign language teacher",
  description: "Learn sign language with an AI teacher that guides you proactively. Practice at your pace with visual sign demonstrations and personalized coaching."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
