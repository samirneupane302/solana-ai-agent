declare module "*.css";

declare module "*.module.css" {
  const classes: { [className: string]: string };
  export default classes;
}

// Extend Window interface to include Buffer
interface Window {
  Buffer: typeof import("buffer").Buffer;
}
