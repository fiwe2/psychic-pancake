
const basePath = new URL(".", self.location.href).pathname;
const sjBase = "https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/scramjet.";
const wispUrl = "wss://scramjet-auth.16180.workers.dev/wisp/";

self.$scramjet = {
  files: {
    wasm: sjBase + "wasm.wasm",
    sync: sjBase + "sync.js"
  }
};

importScripts(
  sjBase + "all.js",
  "https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.7/dist/index.js"
);

const { ScramjetServiceWorker } = $scramjetLoadWorker();

const scramjet = new ScramjetServiceWorker({
  prefix: basePath + "scramjet/"
});

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    (async () => {
      await scramjet.loadConfig();

      scramjet.config.prefix = basePath + "scramjet/";

      return scramjet.route(event)
        ? scramjet.fetch(event)
        : fetch(event.request);
    })()
  );
});

let bareMuxConnectionPromise;

scramjet.addEventListener("request", (event) => {
  event.response = (async () => {
    if (!scramjet.client) {
      if (!bareMuxConnectionPromise) {
        bareMuxConnectionPromise = (async () => {
          const connection = new BareMux.BareMuxConnection(
            basePath + "baremux/worker.js"
          );

          await connection.setTransport(
            "https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2.1.28/dist/index.mjs",
            [{ wisp: wispUrl }]
          );

          return connection;
        })().catch((error) => {
          bareMuxConnectionPromise = undefined;
          throw error;
        });
      }

      scramjet.client = await bareMuxConnectionPromise;
    }

    return scramjet.client.fetch(event.url, {
      method: event.method,
      body: event.body,
      headers: event.requestHeaders,
      credentials: "include",
      mode: event.mode === "cors"
        ? event.mode
        : "same-origin",
      cache: event.cache,
      redirect: "manual",
      duplex: "half"
    });
  })();
});
