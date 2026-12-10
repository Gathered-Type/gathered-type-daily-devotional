// TypeScript 7 checks side-effect imports, including Next's global CSS imports.
declare module "*.css";

// Written by the root layout so browser code uses the server's locale settings.
interface Window {
  __readerLocale?: { site?: string; content?: string }
}
