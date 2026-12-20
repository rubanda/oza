import path from "node:path"
import { fileURLToPath } from "node:url"
import type { NextConfig } from "next"

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui"],
  output: "standalone",
  outputFileTracingRoot: path.join(dirname, "../../"),
  serverExternalPackages: ["pg"],
}

export default nextConfig
