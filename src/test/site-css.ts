import postcss from "postcss";
import tailwind from "tailwindcss3";

/** The page's utility classes, compiled ahead of time so visitors never run a CSS compiler. */
export async function siteCss(): Promise<string> {
  const han = ['"Noto Serif CJK TC"', '"Noto Serif TC"', "serif"];
  const plugin = tailwind({
    content: ["src/site/gia-dien.html"],
    theme: {
      extend: {
        colors: { coffee: "#1B0908", maroon: "#3B0B0D", crimson: "#931522", gold: "#EBCD8F", ivory: "#F1EAD6" },
        fontFamily: { sans: ["Alegreya", ...han], serif: ["Alegreya", ...han], han },
      },
    },
  });
  const source = "@tailwind base;@tailwind components;@tailwind utilities;";
  const result = await postcss([plugin]).process(source, { from: undefined });
  return result.css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, " ").trim() + "\n";
}
