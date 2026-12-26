export default {
  base: process.env.PUBLIC_BASE || "/",
  server: {
    proxy: {
      "/api/": {
        target: "https://jsonplaceholder.typicode.com",
        changeOrigin: true,
        rewrite: (path) => path.slice(4),
      },
    },
  },
};
