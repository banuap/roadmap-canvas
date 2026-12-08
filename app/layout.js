import "./showcase.css";
import "./board.css";
import "./work.css";
import "./theme-schwab.css";

export const metadata = {
  title: "Roadmap Canvas",
  description: "A shared canvas where your team and an AI teammate plan, decide and ship together.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
