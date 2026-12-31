/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    const retired = {
      "emoji-minesweeper": "quarry",
      sudokuflow: "locksmith",
      "classic-snake": "dragon",
      "brick-breaker": "meteor",
      "four-in-row": "lotus",
    };
    return Object.entries(retired).flatMap(([from, to]) =>
      ["", "/zh", "/ja", "/ko", "/de", "/fr"].map((lang) => ({
        source: lang + "/play/" + from,
        destination: lang + "/play/" + to,
        permanent: true,
      })),
    );
  },
  async headers() {
    return ["/api/:path*", "/arcade/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nosnippet" }],
    }));
  },
};

export default nextConfig;
