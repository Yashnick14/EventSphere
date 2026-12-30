import { boot } from "./cloud.js";
boot().catch((error) => {
  console.error(
    JSON.stringify({ event: "cloud_start_failed", type: error.name }),
  );
  process.exitCode = 1;
});
