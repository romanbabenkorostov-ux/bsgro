const archive = require("./src/_data/archive.json");

// Момент сборки: BUILD_NOW (ISO) или текущее время
const buildNow = process.env.BUILD_NOW ? Date.parse(process.env.BUILD_NOW) : Date.now();

module.exports = function(eleventyConfig) {

  // --- Архив: после срока страница миссии в Аргентину не собирается ---
  if (buildNow >= Date.parse(archive.argentinaMission)) {
    eleventyConfig.ignores.add("src/mission-argentina-2027.njk");
  }

  // --- Фильтр: true, если срок iso пуст или ещё не наступил ---
  eleventyConfig.addFilter("visibleNow", (iso) => !iso || buildNow < Date.parse(iso));

  function mapLocation(place) {
    return place.site && !place.useCoordinates ? place.site : place.coords.join(",");
  }
  eleventyConfig.addFilter("mapLocation", mapLocation);

  eleventyConfig.addFilter("drivingRoute", (day, previous, places) => {
    const stops = day.visits.map(visit => visit.place);
    if (stops[0] !== previous) stops.unshift(previous);
    const points = stops.map(i => mapLocation(places[i]));
    const params = new URLSearchParams({
      api: 1, travelmode: "driving", origin: points[0], destination: points.at(-1)
    });
    if (points.length > 2) params.set("waypoints", points.slice(1, -1).join("|"));
    return "https://www.google.com/maps/dir/?" + params;
  });

  // --- Passthrough copy: статика без обработки ---
  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/CNAME");

  // --- PWA: манифест и service worker в корень сайта ---
  eleventyConfig.addPassthroughCopy({ "src/manifest.json": "manifest.json" });
  eleventyConfig.addPassthroughCopy({ "src/sw.js": "sw.js" });

  eleventyConfig.on("eleventy.after", require("./scripts/localize.cjs"));
  eleventyConfig.addWatchTarget("locales");

  // --- Watch targets (для dev-сервера) ---
  eleventyConfig.addWatchTarget("src/css/");
  eleventyConfig.addWatchTarget("src/js/");

  // --- Фильтр: текущий год ---
  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data"
    },
    templateFormats: ["njk", "html", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk"
  };
};
