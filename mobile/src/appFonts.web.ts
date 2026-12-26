// The whole fonts are 30 MB, and nothing showed until they had all arrived. public/fonts/fonts.css lists them in small
// pieces, and the browser fetches only those holding characters on screen (made by scripts/web-fonts.py).
export const useAppFonts = () => true;
