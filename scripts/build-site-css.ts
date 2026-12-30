// Builds the utility classes used by src/site/gia-dien.html into src/site/tailwind.css.
// Run `bun run build:site-css` after adding or removing a class in that page.
import { writeFileSync } from "node:fs";
import { siteCss } from "../src/test/site-css";

writeFileSync("src/site/tailwind.css", await siteCss());
