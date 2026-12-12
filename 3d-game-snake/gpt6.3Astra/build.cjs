const fs = require("fs"),
  esbuild = require("esbuild");
const data = esbuild.buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  write: false,
  minify: true,
  legalComments: "none",
  target: "es2020",
}).outputFiles[0].text.replace(/[ \t]+$/gm, "");
const license = fs.readFileSync(require("path").resolve(require.resolve("three"),"../../LICENSE"), "utf8");
fs.writeFileSync(
  "index.html",
  fs
    .readFileSync("menu.html", "utf8")
    .replace(
      "/*GAME*/",
      () => "/* Three.js\n" + license + "*/\n" + data.replaceAll("</script", "<\\/script"),
    ),
);
