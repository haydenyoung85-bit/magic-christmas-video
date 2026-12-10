import type { VideoProvider } from "./types";

// TODO: implement against the Higgsfield API using HIGGSFIELD_API_KEY.
// start(): submit imageUrl + prompt, return the job id.
// check(): fetch job state and map it to processing | succeeded | failed.
export const higgsfieldProvider: VideoProvider = {
  async start() {
    throw new Error("not implemented");
  },
  async check() {
    throw new Error("not implemented");
  },
};
